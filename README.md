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
- `api/proxy.ts` y `server/proxyApi.ts`: proxy del servidor de Vercel; nunca se integran en el bundle del navegador.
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

Los módulos protegidos se descargan al abrir cada sección. Mientras cargan se conserva la navegación y se muestra un estado de espera; si falla la descarga, se puede reintentar sin borrar la cookie de sesión. Las pruebas de navegador cubren este comportamiento en escritorio y móvil. Los listados consultan páginas al backend y las estadísticas abarcan el filtro completo, sin descargar todas las filas para sumarlas en el navegador.

Login entrega un JWT que permanece únicamente en memoria. La cookie de renovación es `HttpOnly`, `SameSite=Strict` y `Secure` con HTTPS; JavaScript no puede leerla. Al recargar se recupera la sesión mediante `POST /api/auth/refresh` y se conserva la ruta. El perfil vuelve a obtenerse del servidor, sin confiar en datos persistidos del navegador.

El cliente renueva antes de vencer y puede reintentar una petición una vez tras un 401. Varias peticiones comparten una renovación. Si falla la conexión, permite reintentar. Cerrar sesión revoca el acceso en el servidor y elimina la cookie; si falla la revocación, lo comunica y permite reintentar. No declara un cierre completo sin confirmarlo.

No se guardan tokens, contraseñas ni perfiles en `localStorage` o `sessionStorage`. Solo se guarda una señal `easy-finanzas.signed-in=1` para explicar un vencimiento; el acceso no depende de ella. Se eliminan los tokens guardados por la versión anterior. El backend fija un límite absoluto de sesión de 8 horas por defecto; cerrar el navegador normalmente elimina su cookie de sesión, aunque la restauración del navegador puede recuperarla hasta ese límite.

El backend usa un almacén acotado en memoria y una réplica. Reiniciar o desplegar la API exige entrar de nuevo. Consulta el README del backend antes de ampliar réplicas. Recuperación de contraseñas queda fuera del alcance actual.

- `/login`: validación, mostrar/ocultar contraseña, errores y cuenta regresiva de `Retry-After`.
- `/dashboard`: perfil, acceso a los módulos y resumen financiero real: saldo disponible, por cobrar, ingresos netos y gastos del mes de Costa Rica.
- `/clientes`: tabla a todo el ancho con búsqueda, filtros, paginación y acciones por fila. Nuevo cliente y edición abren modales con navegación por teclado. Admin puede activar, desactivar o eliminar con confirmación; si existe historial, la API bloquea la eliminación y el diálogo ofrece desactivar conservando los registros. Cancelar no envía cambios. Los permisos también se comprueban en la API.
- `/trabajos`: directorio con búsqueda y filtros por cliente exacto, fechas Desde/Hasta inclusivas, estado y servicio. El selector de cliente filtra por identificador; la búsqueda por nombre, teléfono o correo permite encontrar clientes fuera de los primeros 100. Listado, totales e indicadores comparten los mismos filtros y cada cambio vuelve a la primera página. El formulario separa horas completas y minutos (`00` a `59`), calcula la vista previa con céntimos enteros para coincidir con el redondeo decimal del backend y valida los límites monetarios antes de enviar. El pago inmediato crea el abono y actualiza la cuenta en una sola operación; permite crear una cuenta inline cuando el usuario es Admin. La edición concilia pagos y cuentas. La ruta permite recarga directa en Nginx y Vercel.
- `/abonos`: búsqueda de trabajos con deuda, registro sin duplicar el mismo intento, vista previa del saldo restante, historial filtrado y anulación con motivo para Admin. Permite crear una cuenta con saldo inicial opcional desde un diálogo que conserva el formulario del abono.
- `/cuentas`: registro con monto inicial opcional, renombrado, activación y desactivación para Admin, consulta de saldo y movimientos con fechas y paginación. Renombrar conserva el saldo; la apertura queda en el libro de movimientos.

Inicio muestra ocho indicadores acumulados: saldos de Efectivo, BCR, BAC y Mutual, la suma de esos cuatro grupos, total facturado con IVA de trabajos vigentes, por cobrar de trabajos y por cobrar de préstamos activos. Las cuentas inactivas y el grupo Otra no integran el total de los cuatro grupos. Al crear o editar una cuenta puedes elegir su grupo; si lo omites al crear, se identifica por el nombre (Caja/Efectivo, BCR, BAC o Mutual). Cambiar el nombre conserva el grupo; modificar el grupo no cambia el saldo ni genera movimientos.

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

Vercel compila Vite y ejecuta la función `api/proxy.ts`. La primera reescritura de `vercel.json` dirige `/api/:path*` a esta función, incluidas rutas anidadas como `/api/auth/refresh`, movimientos y PDF. El adaptador recupera la ruta pública y elimina el parámetro interno de enrutamiento antes de llamar al backend. Esta función reenvía únicamente las rutas permitidas, preserva la cookie y `Retry-After`, limita el tamaño de la solicitud y rechaza destinos sin HTTPS. No reenvía otras cookies del sitio ni cabeceras de IP suministradas por el navegador. El origen del navegador debe coincidir con `Cors__FrontendOrigin` del backend. Cada entorno Preview necesita una configuración de origen explícita; no uses comodines.

En Production, el cliente usa siempre `/api`, incluso si `VITE_API_URL` se configuró por error con la URL de Railway. Mantén esa variable en `/api`; la URL HTTPS de Railway pertenece exclusivamente a `RAILWAY_API_URL`. Llamar directamente a Railway desde el navegador incumple la política `connect-src 'self'` y omite el proxy de cookies. Tras modificar variables, genera un nuevo despliegue; cambiar el valor no actualiza una compilación existente. Verifica también que la rama publicada incluya la corrección del proxy.

`RAILWAY_API_URL` nunca lleva prefijo `VITE_`. No agregues contraseñas, claves JWT ni la conexión de Neon al frontend. La cookie se recibe desde el dominio del frontend a través del proxy, evitando cookies de terceros entre plataformas. Los repositorios, compilaciones y despliegues siguen separados. Los despliegues de producción se verifican en los dominios reales después de fusionar la versión revisada.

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

## Secciones de Finanzas.pdf

El menú agrupa operaciones y consultas; en móvil, **Más secciones** abre las opciones adicionales. Admin dispone además de Usuarios y roles. La API también verifica los permisos.

| Ruta                   | Función                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `/gastos`              | Registrar y editar egresos Personal, BackHoe, Vagoneta o Lujocri; consultar y anular con motivo.      |
| `/transferencias`      | Trasladar y editar fondos entre cuentas propias; revertir ambos lados.                                |
| `/transacciones`       | Libro de movimientos con cuenta, tipo, fechas, entradas y salidas.                                    |
| `/deudas`              | Deudas con proveedores, pagos parciales/totales e historial de pagos y reversiones.                   |
| `/prestamos`           | Préstamos desde una cuenta, con abonos, edición, saldo pendiente y cancelación.                       |
| `/tarjetas`            | Mis tarjetas: agregar, editar y eliminar; consumos por tarjeta, estados y totales sin mover efectivo. |
| `/cotizaciones`        | Presupuestos con múltiples servicios HH.MM, vigencia, IVA y PDF entregable sin notas internas.        |
| `/reportes`            | Reportes: consulta de trabajos, filtros, horas, saldos y descarga de estados de cuenta PDF.           |
| `/historial`           | Enlace anterior: redirige a `/reportes`.                                                              |
| `/actividad-economica` | Flujos del período, saldos y compromisos actuales.                                                    |
| `/usuarios`            | Gestión de usuarios y catálogo fijo Admin/User; creación, acceso y restablecimiento de contraseña.    |

`features/finanzas` reúne filtros, directorios, selección de cuentas/clientes, validadores de contratos y el estado compartido de los editores. Cada módulo tiene su propio directorio, hook de edición, formularios y diálogos accesibles con `Modal`, confirmaciones y foco restaurado, siguiendo el patrón de Clientes y Trabajos. Gastos, transferencias, tarjetas y préstamos se crean y editan en modal; las operaciones financieras conservan el `operacionId` en reintentos para no duplicar dinero. Los préstamos exigen cuenta origen y solo permiten `Pagado` con saldo cero. Los totales, horas y permisos los decide la API. La descarga de PDF reutiliza renovación de sesión y no pone tokens en URLs ni almacenamiento del navegador.

Los flujos completos se prueban en `tests/fullstack/finanzas.spec.ts` con API y PostgreSQL temporal en escritorio/móvil: traslados, gastos, deudas, anulaciones, préstamos con abono previo a `Pagado`, consumos de tarjeta en `Pendiente`, cotizaciones, descargas PDF y administración de usuarios. Los fixtures nunca usan `.env` ni Neon.

## Vista de revisión con base aislada

Los nuevos módulos requieren las migraciones `ModulosFinancieros` y `FinanzasEdicionYPrestamos` del backend antes de usarse con una base existente. Para revisar sin modificar Neon, inicia por separado `bash scripts/start-review.sh` en el backend y después el mismo comando en este repositorio. Este script reconstruye únicamente el frontend. **No aplicar la migración nueva en Neon sin autorización.**

Abre `http://127.0.0.1:5183/login`. Cuenta sintética: `revision@easyfinanzas.local`, contraseña `RevisionLocal123!`. La API de revisión usa 5088 y PostgreSQL privado en Docker; no se copian datos reales. Los scripts normales, la configuración de Vercel y el proxy hacia Railway siguen independientes. Revisa y aplica las migraciones del backend al entorno autorizado antes de desplegar esta versión sobre Neon.

El teléfono de clientes se mantiene obligatorio. La lista de importación usa `00000000` como número temporal cuando falta un número válido, por instrucción del usuario, y lo identifica en notas. No requiere una migración de teléfono.

## Entrada de montos en colones

Todos los campos de dinero reutilizan `ColonesInput`: al escribir `2000` muestran `₡ 2.000`; los céntimos usan coma (`2.000,50`). Los puntos de miles se agregan mientras se escribe y se puede pegar un monto formateado. El valor que recibe la API sigue siendo numérico, sin símbolos ni separadores de miles. Los importes de consulta también usan puntos de miles y coma decimal.

El control conserva el cursor al editar, valida límites y precisión, y distingue un campo vacío de uno inválido. Completar visualmente los céntimos al salir no cambia el valor del reintento. Se aplica a aperturas de cuentas, tarifas de trabajos y cotizaciones, abonos, gastos, transferencias, deudas, préstamos y tarjetas. Horas, minutos y porcentajes conservan sus controles propios.

La interfaz de los módulos financieros comparte `PaginaFinanciera`, `DirectorioFinanciero`, `ActionButton` y `Modal`: los listados ocupan todo el ancho, los nombres y montos tienen estilos consistentes y las acciones de edición usan azul. Los formularios se distribuyen en dos columnas cuando hay espacio y en una en móvil; el encabezado del modal permanece visible mientras se desplaza su contenido. Las confirmaciones se renderizan dentro del mismo diálogo y conservan sus bloqueos durante el envío. La prueba `modulos-ui.spec.ts` comprueba los nueve formularios, la accesibilidad y que cancelar no envíe cambios.

En Abonos, Admin dispone de **Editar** y **Eliminar** como botones en la tabla. La edición abre los datos actuales, conserva el trabajo y el cliente y permite corregir fecha, cuenta, monto y nota. Se detectan cambios simultáneos y el servidor ajusta los saldos en una sola transacción. Eliminar solicita un motivo, revierte el pago y borra el registro del abono; los movimientos de cuenta conservan el respaldo de los saldos. Los registros anulados anteriormente pueden borrarse sin volver a mover dinero. También se pueden corregir pagos inmediatos: al modificar su importe o cuenta pasan a administrarse como abonos independientes y se sincroniza el trabajo.

### Cobro de Vagoneta

En Nuevo trabajo y Editar trabajo, Vagoneta permite elegir Por hora o Por viaje. Por hora conserva horas, minutos y tarifa por hora; Por viaje muestra cantidad entera de viajes y precio por viaje en colones. Ambos calculan subtotal, IVA y total con la misma regla del backend. BackHoe conserva el cobro por hora. La tabla y el detalle distinguen las unidades y muestran el precio correspondiente. Requiere la migración `TrabajoCobroViajes` del repositorio backend.

### Cotización profesional de PIS

El detalle de Cotizaciones muestra el logo original de PIS Movimientos de tierra y una tabla con cada servicio, descripción, horas/minutos, tarifa e importe. La vista agrega horas por equipo y horas totales, subtotal, IVA si aplica y total. La tabla se desplaza horizontalmente en pantallas pequeñas. La descarga usa el documento generado por el backend y un nombre único `COT-fecha-referencia-PIS.pdf`. Las notas internas permanecen separadas de la vista del documento y se excluyen del PDF.

### Mis tarjetas de crédito

En `/tarjetas`, Admin puede agregar tarjetas desde **Mis tarjetas → Nueva tarjeta**, editar sus datos y eliminarlas con confirmación. Se registra nombre, banco y, opcionalmente, los últimos cuatro dígitos. Los consumos seleccionan las tarjetas del catálogo del backend. La eliminación retira la tarjeta de nuevas operaciones y conserva sus consumos anteriores, visibles con la indicación «eliminada». Las estadísticas y filtros admiten las tarjetas nuevas y mantienen el historial de BAC y Mutual.

Requiere la migración `CatalogoTarjetasCredito` del repositorio backend antes del despliegue. El proxy Vercel permite las rutas de catálogo; cada repositorio conserva su Dockerfile y su configuración de despliegue independiente.

Se retiraron los antiguos componentes `AnularRegistro` y `useGestionFinanciera`, reemplazados por los diálogos y editores financieros compartidos. Los datos de revisión, PDFs generados y registros de prueba permanecen en directorios ignorados por Git.

Los estados de consumo de tarjetas son **Pendiente** y **Pagado**. Los formularios y filtros usan esas dos opciones; los indicadores muestran únicamente lo pendiente por pagar. Las anulaciones se conservan como historial y aparecen identificadas aparte, sin permitir editar esos registros. Cambiar el estado no genera movimientos en cuentas bancarias. Requiere la migración `EstadosPagoTarjetas` del backend.

En Reportes se prepara un Reporte de Trabajo con presentación PIS. Pendiente incluye pendientes y parciales: muestra Total del trabajo, Abonado y Por cobrar, y el resumen final distingue Total de trabajos, Abonos aplicados y Total por Pagar. Los abonos se descuentan del saldo sin alterar los importes originales. Sin IVA se omite el subtotal repetido; el IVA en cero queda vacío u oculto. Todos los estados y Pagado mantienen el detalle de importes originales. La pantalla y el PDF excluyen anulados, y los totales del backend abarcan todo el filtro.

El buscador **Buscar trabajo para agregar** localiza trabajos por código, cliente o descripción y permite sumarlos a la selección del reporte; cada trabajo agregado se muestra con su importe y se puede quitar individualmente o con **Quitar todos**. La selección se envía como `ids` repetidos y se une a los filtros vigentes sin duplicados, así que la tabla, los totales y el PDF reflejan el mismo conjunto. El límite es de 100 trabajos específicos por reporte para mantener la URL del PDF dentro de lo que aceptan los proxies.

En Trabajos, Vagoneta permite activar **Agregar material** al cobrar por hora o por viaje. El nombre, la cantidad y el precio unitario se editan junto al transporte; la vista previa separa transporte y material, suma ambos y aplica el IVA. Reportes muestra el material como un renglón con su cantidad, precio e importe. El backend confirma los cálculos y ajusta los pagos existentes en una sola operación.

Puedes agregar varios materiales con **Agregar otro material** y quitar cada renglón de forma independiente. Los materiales se conservan al cambiar entre cobro por hora y por viaje. La vista previa suma todos sus importes y el documento de cobro muestra cada uno por separado.

La tabla de Reportes sigue el orden servicio, horas/viajes, descripción, tarifa e importes. El PDF presenta una sola tabla con los materiales como renglones y un único subtotal, IVA cuando corresponde y total general al final.

## Primitivas compartidas y calidad

La aplicación compila con `strict: true`. Los formatos de moneda y fechas provienen de `shared/format`; los límites monetarios están en `shared/constants`. Los exports anteriores de Trabajos se conservan temporalmente para compatibilidad, pero los consumidores internos ya usan las rutas compartidas. Los formatters `Intl` de fecha se reutilizan en vez de reconstruirse por cada celda.

`usePagedDirectory` centraliza filtros, reinicio de página, debounce, abort de consultas anteriores y corrección de páginas inexistentes. Lo usan Clientes, Trabajos, Abonos, Cuentas y los directorios financieros. La cancelación de lecturas no cancela una operación financiera ya enviada.

`useRecordEditor` centraliza la selección, la exclusión de doble envío, el estado ocupado, los errores y el cierre tras éxito. Clientes, Trabajos y los editores financieros lo utilizan, conservando sus reglas propias. `EditorModal` comparte el marco del diálogo; `useDialogForm` evita que la finalización tardía de otro formulario desbloquee el actual. Las formas de cada módulo se mantienen explícitas para no mezclar permisos o reglas de dinero.

Los estilos base de formularios se cargan desde `main.tsx`. Modal y Paginacion importan sus propios estilos; abrir una ruta directamente produce la misma presentación que visitarla después de Clientes. La prueba `sharedStyles.spec.ts` comprueba estilos calculados antes y después de navegar, en escritorio y móvil. Las pruebas de hooks comprueban respuestas tardías, páginas vacías, envíos duplicados y errores que conservan el modal.

## IVA por pagar y dinero sin IVA

Inicio muestra diez indicadores, incluidos «IVA por pagar» y «Lo que tengo (sin IVA)». Ambos provienen de `/api/estadisticas/resumen`: el segundo resta el IVA por pagar al total de cuentas activas Efectivo, BCR, BAC y Mutual. El corte de IVA es compartido por todos los usuarios y su fecha se muestra en hora de Costa Rica. Antes del primer corte se incluyen los trabajos existentes con IVA.

El botón `↻` aparece solo para administradores. Abre una confirmación que exige escribir `corte` antes de habilitar «Sí, reiniciar IVA». El backend vuelve a comprobar rol, palabra y corte anterior. Tras confirmar, se muestran los importes devueltos por el servidor; los trabajos anteriores conservan su historial y sus montos. Cancelar o introducir otra palabra no realiza el reinicio.

Para comprobarlo: registra un trabajo con IVA, verifica ambos indicadores, abre `↻`, prueba cancelar y después escribe `corte` y confirma. El IVA queda en cero y el dinero sin IVA vuelve al total de cuentas. Recarga para verificar la persistencia; crea otro trabajo con IVA para comprobar que empieza el nuevo período. Anular ese trabajo lo excluye del contador. Un usuario de rol `User` puede consultar las tarjetas y la fecha del corte, pero no reiniciarlo. Las pruebas de navegador reales se ejecutan con `npm run test:integration -- ../backend_finanzas iva-control.spec.ts inicio.spec.ts` contra una base temporal.
