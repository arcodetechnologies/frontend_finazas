# Easy Finanzas · Frontend

React, Vite y TypeScript. Repositorio independiente del backend, preparado para Vercel y con su propio Dockerfile. El navegador consulta `/api` en su mismo origen; un proxy comunica esas peticiones al backend. Solo el backend conoce Neon.

## Organización

- `src/app`: composición, rutas y layout.
- `src/pages`: login, dashboard, clientes, trabajos, abonos y cuentas.
- `src/features/auth`: login, recuperación y renovación de sesión.
- `src/features/clientes`: API, formulario, directorio, detalle y hooks.
- `src/features/trabajos`: API, catálogos, editor, formulario, directorio, detalle y cálculo de vista previa.
- `src/features/abonos`: registro, historial, detalle y anulación de cobros.
- `src/features/cuentas`: cuentas, saldo inicial opcional y libro de movimientos.
- `src/features/estadisticas`: contratos y consultas de agregados calculados por la API.
- `src/shared`: cliente HTTP, iconos, tarjetas de indicadores, paginación y carga remota cancelable.
- `api/[...path].ts` y `server/proxyApi.ts`: proxy del servidor de Vercel; nunca se integran en el bundle del navegador.
- `tests/unit`, `tests/e2e`, `tests/fullstack`: pruebas de componentes, navegador y sistema real.

## Desarrollo local

Requiere Node.js 22.12 o superior compatible con Vite. Crea `.env` desde `.env.example` solo si aún no existe:

```dotenv
VITE_API_URL=/api
DEV_API_TARGET=http://127.0.0.1:5078
```

Desde este repositorio:

```bash
npm ci
npm run dev
```

Abre `http://localhost:5173`. Vite usa un puerto fijo y reenvía `/api` mediante `DEV_API_TARGET`. Inicia el backend por separado desde su repositorio. Su `Cors__FrontendOrigin` debe coincidir con el origen que abres en el navegador. Reinicia Vite tras modificar `.env`.

## Sesión y funcionalidad

Login entrega un JWT que permanece únicamente en memoria. La cookie de renovación es `HttpOnly`, `SameSite=Strict` y `Secure` con HTTPS; JavaScript no puede leerla. Al recargar se recupera la sesión mediante `POST /api/auth/refresh` y se conserva la ruta. El perfil vuelve a obtenerse del servidor, sin confiar en datos persistidos del navegador.

El cliente renueva antes de vencer y puede reintentar una petición una vez tras un 401. Varias peticiones comparten una renovación. Si falla la conexión, permite reintentar. Cerrar sesión revoca el acceso en el servidor y elimina la cookie; si falla la revocación, lo comunica y permite reintentar. No declara un cierre completo sin confirmarlo.

No se guardan tokens, contraseñas ni perfiles en `localStorage` o `sessionStorage`. Solo se guarda una señal `easy-finanzas.signed-in=1` para explicar un vencimiento; el acceso no depende de ella. Se eliminan los tokens guardados por la versión anterior. El backend fija un límite absoluto de sesión de 8 horas por defecto; cerrar el navegador normalmente elimina su cookie de sesión, aunque la restauración del navegador puede recuperarla hasta ese límite.

El backend usa un almacén acotado en memoria y una réplica. Reiniciar o desplegar la API exige entrar de nuevo. Consulta el README del backend antes de ampliar réplicas. Recuperación de contraseñas queda fuera del alcance actual.

- `/login`: validación, mostrar/ocultar contraseña, errores y cuenta regresiva de `Retry-After`.
- `/dashboard`: perfil, acceso a los módulos y resumen financiero real: saldo disponible, por cobrar, ingresos netos y gastos del mes de Costa Rica.
- `/clientes`: búsqueda, filtros, paginación, registro, edición y activación/desactivación para Admin. Los permisos también se comprueban en la API.
- `/trabajos`: directorio con búsqueda, filtros por estado y servicio, registro, edición y anulación para Admin. El formulario separa horas completas y minutos (`00` a `59`), calcula la vista previa con céntimos enteros para coincidir con el redondeo decimal del backend y valida los límites monetarios antes de enviar. El buscador de clientes consulta todos los clientes activos, con resultados limitados a 100 por búsqueda y conservando la selección actual. El pago inmediato crea el abono y actualiza la cuenta en una sola operación; permite crear una cuenta inline cuando el usuario es Admin. Un trabajo con pagos solo admite editar la descripción, y anular conserva el historial. La ruta permite recarga directa en Nginx y Vercel.
- `/abonos`: búsqueda de trabajos con deuda, registro sin duplicar el mismo intento, vista previa del saldo restante, historial filtrado y anulación con motivo para Admin. Permite crear una cuenta con saldo inicial opcional desde un diálogo que conserva el formulario del abono.
- `/cuentas`: registro con monto inicial opcional, renombrado, activación y desactivación para Admin, consulta de saldo y movimientos con fechas y paginación. Renombrar conserva el saldo; la apertura queda en el libro de movimientos.

Inicio y Trabajos reutilizan `StatCards`. Los indicadores de trabajos provienen de `/api/estadisticas/trabajos`, comparten los filtros del listado y abarcan todos los resultados, independientemente de la página visible. El resumen proviene de `/api/estadisticas/resumen`; las aperturas cuentan en el saldo, pero no como ingresos. Durante la carga se muestra una espera y los errores permiten reintentar. Los estados de los trabajos representan su cobro: Pendiente, Parcial, Pagado y Anulado.

## Docker independiente

Para mantener solo este frontend activo en segundo plano:

```bash
bash scripts/start-local.sh
```

Abre `http://localhost:5173/login`. El backend se inicia **aparte**, con su propio `scripts/start-local.sh`. Los dos scripts usan la red `easy-finanzas-local`, con etiqueta de propiedad; cada contenedor tiene su proceso, imagen, arranque y parada. Compartir la red no combina los proyectos ni inicia el otro servicio.

Nginx envía `/api` a `http://easy-finanzas-api-local:8080`. Puedes cambiar ese destino al iniciar con `LOCAL_API_UPSTREAM`; solo admite un destino de confianza. La configuración no se integra en el JavaScript público. El frontend puede arrancar sin la API; sus peticiones devolverán un error 503 comprensible hasta que esté disponible.

Para actualizar después de cambiar código:

```bash
bash scripts/stop-local.sh
bash scripts/start-local.sh
```

Los scripts comprueban la propiedad del contenedor. Los registros de construcción quedan en `artifacts/frontend-image.log`, ignorados por Git y Docker. Para usar Vite, detén el contenedor y libera 5173.

Ejecución manual, con una red creada y el backend independiente conectado a ella:

```bash
docker build -t easy-finanzas-web .
docker run --rm --name easy-finanzas-web --network easy-finanzas-local -p 3000:8080 -e API_UPSTREAM=http://easy-finanzas-api-local:8080 easy-finanzas-web
```

En este ejemplo configura el backend con `Cors__FrontendOrigin=http://localhost:3000`. Ambos contenedores corren sin privilegios. Nginx sirve las rutas SPA y envía CSP, `nosniff`, `Referrer-Policy` y protección de frames en páginas, assets y errores.

## Vercel y Railway

Conecta **este repositorio frontend** como proyecto Vercel independiente:

| Opción            | Valor                                                       |
| ----------------- | ----------------------------------------------------------- |
| Framework         | Vite                                                        |
| Build Command     | `npm run build`                                             |
| Output Directory  | `dist`                                                      |
| Root Directory    | Raíz de este repositorio                                    |
| `VITE_API_URL`    | `/api` o sin definir                                        |
| `RAILWAY_API_URL` | `https://tu-api.up.railway.app`, variable solo del servidor |

Vercel compila Vite y ejecuta la función `api/[...path].ts`. Esta función reenvía únicamente las rutas permitidas de autenticación, clientes, trabajos, abonos, cuentas y estadísticas, preserva la cookie y `Retry-After`, limita el tamaño de la solicitud y rechaza destinos sin HTTPS. No reenvía otras cookies del sitio ni cabeceras de IP suministradas por el navegador. El origen del navegador debe coincidir con `Cors__FrontendOrigin` del backend. Cada entorno Preview necesita una configuración de origen explícita; no uses comodines.

`RAILWAY_API_URL` nunca lleva prefijo `VITE_`. No agregues contraseñas, claves JWT ni la conexión de Neon al frontend. La cookie se recibe desde el dominio del frontend a través del proxy, evitando cookies de terceros entre plataformas. Los repositorios, compilaciones y despliegues siguen separados. No se ha publicado nada desde este trabajo local.

Tras un despliegue autorizado, verifica:

```bash
bash scripts/check-deployment.sh https://tu-frontend.vercel.app
```

Comprueba cabeceras y que el proxy llega al backend, acepta el origen correcto y rechaza un origen ajeno. No usa credenciales ni crea clientes. El backend tiene su propio script de comprobación de readiness. La validación en plataformas reales sigue requiriendo desplegar y configurar los peers de confianza de Railway.

## Pruebas reproducibles

```bash
npm run check
npx playwright install chromium
npm run test:e2e
bash scripts/smoke-docker.sh
bash scripts/test-fullstack.sh ../backend_finanzas
```

- `check`: tipos de app, proxy y pruebas; lint, formato, pruebas unitarias y compilación.
- `test:e2e`: recorridos rápidos con API simulada, accesibilidad y versiones escritorio/móvil en un servidor aislado en 4174.
- `smoke-docker.sh`: frontend independiente sin API, rutas, cabeceras, error controlado y usuario sin privilegios. Nginx limita la resolución DNS a un segundo para responder 503 dentro del tiempo del chequeo cuando falta la API; los fallos incluyen diagnóstico del contenedor.
- `test-fullstack.sh`: recibe el checkout independiente del backend; crea dos imágenes y un PostgreSQL temporal sin puertos de base publicados. Aplica migraciones y crea una cuenta exclusivamente en esa base. Prueba login, cookie HttpOnly, recarga, clientes persistidos, trabajos y pago inmediato, aperturas, abonos parciales y completos, anulaciones, movimientos y estadísticas en escritorio/móvil. Después detiene PostgreSQL para comprobar readiness. No lee `.env`, no accede a Neon y elimina contenedores, imágenes y red de prueba al salir.

Para usar Chrome instalado en Linux:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome npm run test:e2e
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome bash scripts/test-fullstack.sh ../backend_finanzas
```

`.github/workflows/ci.yml` prepara las comprobaciones de este repositorio. `integration.yml` permite ejecutar manualmente la integración contra otro repositorio backend y exige un SHA completo revisado. Si ese repositorio es privado, configura un `BACKEND_READ_TOKEN` con permiso de lectura exclusivamente sobre él. Los workflows no publican ni despliegan y quedan locales hasta autorizar subir el código.

## Git

La carpeta conserva su nombre `frontend_finazas`, su `.git` y su remoto `origin` para mantener las rutas del IDE. El backend pertenece a otro repositorio. Ejecuta Git desde la carpeta correspondiente. `.env`, dependencias, compilaciones y artefactos están ignorados; el código editable está en `src`, `server` y `api`.
