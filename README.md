# Noir - CI/CD

Caso académico del curso Herramientas de Desarrollo.

## Estructura

- `src/`: programa Java del módulo de reservas.
- `test/`: pruebas automáticas.
- `public/`: frontend HTML5, Bootstrap 5, Bootstrap Icons y JavaScript modular.
- `tests/`: prueba de navegador y servidor auxiliar del frontend.
- `backend/`: API Spring Boot con Java 21 y Maven Wrapper.
- `compose.yaml`: frontend Nginx, backend Java 21 y MySQL con volumen persistente.
- `.env.example`: variables de ejemplo; copiar a `.env` para uso local.
- `.github/workflows/`: flujos de Integración Continua, Control de Calidad y Despliegue Continuo.

## Flujo

feature/* → Pull Request a develop → CI → Pull Request a main → QA → main → validación → CD

## Backend: catálogo, autenticación y reservas

Requiere un JDK 21 y conexión a Internet en la primera ejecución para descargar
Maven y las dependencias. No requiere Maven instalado globalmente. Para ejecutar
la aplicación se requiere MySQL; Docker y Docker Compose permiten iniciarlo localmente.
Configurar `JAVA_HOME` con la carpeta del JDK 21 y añadir su directorio `bin` al `PATH`.

Se utiliza Spring Boot 4.2.0, Spring Web MVC, Spring Data JPA, MySQL Connector,
Bean Validation, Spring Security, JJWT 0.13.0 y Spring Boot Test. El Maven Wrapper
oficial 3.3.4 descarga Maven 3.9.11 automáticamente. El frontend consume la API REST
mediante `fetch`, sin frameworks de frontend ni proceso de compilación.
No hay Flyway, OAuth2, recuperación de contraseña, refresh tokens
ni alquileres, devoluciones, pagos o multas en esta etapa.

### Configurar e iniciar MySQL

Desde la raíz del repositorio:

```powershell
Copy-Item .env.example .env
```

Si `.env` ya existe, conservarlo. Completar `DB_PASSWORD` y `MYSQL_ROOT_PASSWORD`
con contraseñas locales distintas. El ejemplo no contiene credenciales reales.
Usar líneas `CLAVE=VALOR`, sin comillas, y mantener `.env` fuera de Git.

Completar también `JWT_SECRET`: Base64 de al menos 32 bytes aleatorios. No hay una
clave predeterminada; la aplicación no arranca si falta o es insuficiente. Para
generarla y añadirla a un `.env` existente que todavía no tenga esta variable:

```powershell
$jwtSecret = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
Add-Content .env "JWT_SECRET=$jwtSecret"
```

Si `JWT_SECRET` ya existe, actualizar esa línea en lugar de duplicarla. No compartir
el secreto ni imprimirlo en registros. En Linux/macOS puede generarse con `openssl rand -base64 32`.

```sh
docker compose config --quiet
docker compose up -d --wait mysql
docker compose ps
```

Compose carga `.env` automáticamente. El backend ejecutado con Maven requiere
que esas variables se carguen en su terminal, como se muestra abajo.

| Variable | Uso |
|---|---|
| `DB_HOST` | Host del backend hacia MySQL; `localhost` al ejecutar Java localmente. |
| `DB_PORT` | Puerto local de MySQL; por defecto `3306`. Cambiarlo si está ocupado. |
| `DB_NAME` | Base de datos; por defecto `noir_reservas`. |
| `DB_USER` | Usuario de aplicación creado por el contenedor; no usar `root`. |
| `DB_PASSWORD` | Contraseña del usuario de aplicación; obligatoria. |
| `MYSQL_ROOT_PASSWORD` | Contraseña de administración del contenedor; obligatoria. |
| `DEMO_DATA_ENABLED` | Activa la carga de vehículos de demostración. |
| `JWT_SECRET` | Secreto Base64 de al menos 32 bytes aleatorios, obligatorio. |
| `JWT_EXPIRATION_SECONDS` | Duración positiva del token en segundos; por defecto `3600`. |
| `CORS_ALLOWED_ORIGINS` | Orígenes permitidos separados por comas. Por defecto `http://localhost:5500,http://127.0.0.1:5500`. |
| `ADMIN_ENABLED` | `true` para crear el administrador inicial solo en perfil `dev`; por defecto `false`. |
| `ADMIN_NOMBRE` | Nombre del administrador inicial. |
| `ADMIN_CORREO` | Correo del administrador inicial, requerido si se habilita. |
| `ADMIN_PASSWORD` | Contraseña inicial de al menos 8 caracteres, requerida si se habilita. |

MySQL 8.4 guarda los datos en el volumen externo `noir-reservas_mysql_data`.
Desde la etapa 7.1 no publica puertos por defecto: para Java ejecutado en el
anfitrión, utilizar el override descrito al final. `docker compose down` retira
los contenedores sin borrar ese volumen. No utilizar `down -v`.
Las variables de inicialización de MySQL solo crean usuarios y contraseñas al
iniciar un volumen vacío; cambiar `.env` no cambia las contraseñas de un volumen existente.

El perfil predeterminado `dev` utiliza Hibernate `ddl-auto=update`, apropiado
para desarrollo. No es una estrategia de migración para producción. No se usa Flyway.

### Ejecutar en Windows (PowerShell)

Desde la raíz del repositorio:

```powershell
Get-Content .env | ForEach-Object {
    if ($_ -match '^([A-Z_][A-Z0-9_]*)=(.*)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
    }
}
cd backend
.\mvnw.cmd spring-boot:run
```

### Ejecutar en Linux o macOS

```sh
set -a
. ./.env
set +a
cd backend
sh ./mvnw spring-boot:run
```

El backend escucha en el puerto `8080`. Para detenerlo, usar `Ctrl+C`.
Consultar `GET http://localhost:8080/api/health` desde el navegador o PowerShell:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
```

Respuesta HTTP `200` con contenido JSON:

```json
{"status":"UP"}
```

Este endpoint comprueba que la aplicación responde; no comprueba servicios externos.

### Autenticación JWT y roles

| Petición | Acceso y respuesta |
|---|---|
| `POST /api/auth/registro` | Público. Recibe `nombre`, `correo`, `password`; devuelve perfil y HTTP `201`. |
| `POST /api/auth/login` | Público. Recibe `correo`, `password`; devuelve `token`, `tipo`, `expiresIn` y `usuario`. |
| `GET /api/auth/perfil` | Requiere `Authorization: Bearer <token>`; devuelve el perfil actual. |

Todos los registros públicos reciben `CLIENTE` y estado activo, aunque se envíen
otros valores. El correo se guarda en minúsculas y debe ser único. Se valida su
formato, nombre no vacío y contraseña de al menos 8 caracteres y hasta 72 bytes
UTF-8 (límite de BCrypt). Las respuestas usan DTO sin contraseña ni hash.

Ejemplo PowerShell con credenciales ficticias para uso local; elegir una contraseña propia:

```powershell
$datos = @{ nombre = 'Cliente de prueba'; correo = 'cliente@example.test'; password = 'Cambiar-local-123' }
Invoke-RestMethod 'http://localhost:8080/api/auth/registro' -Method Post `
    -ContentType 'application/json' -Body ($datos | ConvertTo-Json)
$login = Invoke-RestMethod 'http://localhost:8080/api/auth/login' -Method Post `
    -ContentType 'application/json' -Body (@{ correo = $datos.correo; password = $datos.password } | ConvertTo-Json)
Invoke-RestMethod 'http://localhost:8080/api/auth/perfil' `
    -Headers @{ Authorization = "Bearer $($login.token)" }
```

Errores: `400` para datos/JSON inválidos, `401` para credenciales incorrectas,
usuarios inactivos o tokens ausentes, alterados o expirados, `403` por falta de rol
y `409` para correo duplicado. Login usa el mismo mensaje para correo inexistente,
contraseña incorrecta y usuario inactivo. Los errores no incluyen datos sensibles.

La autenticación es stateless: sin sesión, formulario de login ni HTTP Basic.
JWT usa HS256, emisor `noir-reservas`, ID de usuario, identificador de token y
expiración. Las contraseñas se guardan con BCrypt. El filtro consulta el usuario
en cada petición autenticada: cambiar su estado o rol se refleja en los tokens
existentes. No se guardan roles como fuente de autorización en el token.

`/api/health`, GET del catálogo e imágenes siguen públicos. `/api/admin/**`
requiere `ADMIN` y contiene los endpoints de gestión administrativa.
El resto de rutas requiere autenticación. Las pruebas incluyen rutas temporales
que existen únicamente en el contexto de pruebas para verificar `CLIENTE` y `ADMIN`.

### Administrador inicial de desarrollo

En `.env`, configurar `ADMIN_ENABLED=true`, `ADMIN_NOMBRE`, `ADMIN_CORREO` y
`ADMIN_PASSWORD`. Cargar las variables y arrancar con el perfil `dev` (predeterminado).
Si el correo ya corresponde a un administrador, se conserva su hash y no se duplica
ni se reactiva. Si pertenece a un cliente, el arranque falla sin elevar su rol.
Cambiar `ADMIN_PASSWORD` no cambia la contraseña de un administrador ya creado.
Tras crearlo puede dejarse `ADMIN_ENABLED=false` y retirar `ADMIN_PASSWORD` del entorno.
No se crea un administrador automáticamente en el perfil `test`.

### CORS e integración futura

Configurar orígenes exactos, sin comodines, rutas ni barra final. Para Pages se
añadiría `https://<usuario>.github.io` (sin `/noir-reservas`); para Azure, el origen
HTTPS real del frontend. No se habilitan cookies ni credenciales CORS: el cliente
envía el JWT en `Authorization`. Se admiten GET, POST, PUT, PATCH y OPTIONS y las cabeceras
Authorization y Content-Type. Las solicitudes preflight se procesan antes de autenticar.

CSRF está desactivado porque la autenticación usa exclusivamente tokens explícitos
en esa cabecera, sin cookies de sesión. Usar HTTPS al desplegar. El backend no
almacena el token en el navegador. Para cerrar sesión, el cliente descarta el JWT;
no hay endpoint de logout ni revocación individual de tokens. Rotar el secreto
invalida los tokens firmados con el anterior.

### Catálogo público

| Petición | Resultado |
|---|---|
| `GET /api/vehiculos` | Lista de vehículos activos, ordenados por ID. |
| `GET /api/vehiculos/{id}` | Detalle; HTTP `404` si no existe o está inactivo. |

Filtros opcionales y combinables: `marca`, `categoria`, `precioMin` y `precioMax`.
Marca y categoría utilizan coincidencia exacta ignorando mayúsculas y espacios
en los extremos; para Sedán se utiliza la tilde. Los límites de precio son inclusivos.
Un filtro sin coincidencias devuelve `[]`; precios negativos, no numéricos, con
más de dos decimales o un rango invertido devuelven HTTP `400`.

```powershell
Invoke-RestMethod 'http://localhost:8080/api/vehiculos'
Invoke-RestMethod 'http://localhost:8080/api/vehiculos?marca=Toyota&categoria=SUV&precioMin=250&precioMax=300'
Invoke-RestMethod 'http://localhost:8080/api/vehiculos?categoria=Sed%C3%A1n'
# Sustituir el ID por uno obtenido del listado.
Invoke-RestMethod 'http://localhost:8080/api/vehiculos/1'
```

El DTO incluye `id`, `marca`, `modelo`, `categoria`, `placa`, `precioDiario`,
`transmision`, `imagen` y `activo`. Los precios son importes diarios en soles.
Las rutas de imagen son relativas al origen del backend.

### Datos de demostración y modelo

En desarrollo se insertan nueve vehículos activos, sin duplicarlos por placa ni
sobrescribir sus datos al reiniciar. Puede desactivarse con `DEMO_DATA_ENABLED=false`.
No se crean usuarios de catálogo ni reservas de demostración. El administrador
inicial es independiente y solo se crea si se habilita explícitamente en desarrollo.

| Categoría | Marca y modelo | Placa ficticia | Precio diario | Transmisión |
|---|---|---|---|---|
| Sedán | Toyota Corolla | DEMO-001 | S/ 200.00 | Automática |
| Sedán | Hyundai Elantra | DEMO-002 | S/ 190.00 | Automática |
| Sedán | Kia Cerato | DEMO-003 | S/ 180.00 | Manual |
| SUV | Hyundai Tucson | DEMO-004 | S/ 250.00 | Automática |
| SUV | Mazda CX-5 | DEMO-005 | S/ 300.00 | Automática |
| SUV | Toyota RAV4 | DEMO-006 | S/ 280.00 | Automática |
| Pickup | Toyota Hilux | DEMO-007 | S/ 320.00 | Manual |
| Pickup | Ford Ranger | DEMO-008 | S/ 350.00 | Automática |
| Pickup | Nissan Frontier | DEMO-009 | S/ 310.00 | Manual |

El frontend utiliza nueve fotografías locales de los modelos concretos, obtenidas
de Wikimedia Commons con licencias de reutilización verificadas. Créditos, autores,
enlaces originales y licencias están en `public/img/creditos.json` y se muestran
en `creditos.html`. Se conservan las licencias originales de cada imagen y se
realiza únicamente su encuadre visual mediante CSS. Año, versión y color son
referenciales. `public/js/images.js` asocia cada modelo de la API con su fotografía;
no contiene vehículos ni precios simulados. Las ilustraciones anteriores del backend
se conservan por compatibilidad, pero no se usan para presentar los nueve modelos.

La portada utiliza una fotografía de un Porsche 718 Cayman en carretera, de Kahl
Orr, obtenida de Unsplash bajo su licencia de uso. Su fuente, autor y licencia
también están en `public/img/creditos.json` y en la página de créditos. Es una
imagen de presentación; no representa una incorporación al catálogo.

Las entidades son `Usuario`, `Vehiculo` y `Reserva`. Cada reserva referencia un
usuario y un vehículo mediante claves foráneas y relaciones `ManyToOne`, sin
borrados en cascada. Los enums se almacenan como texto: `Rol` (`CLIENTE`, `ADMIN`)
y `EstadoReserva` (`CONFIRMADA`, `CANCELADA`). Precios e importes usan `BigDecimal`
y columnas `DECIMAL`; placa y correo tienen restricciones únicas. El campo de
contraseña almacena exclusivamente hashes BCrypt para usuarios creados por autenticación.

### Reservas

| Petición | Acceso | Resultado |
|---|---|---|
| `POST /api/reservas/cotizar` | Público | Disponibilidad, días, tarifa diaria y total; HTTP `200`. |
| `POST /api/reservas` | JWT con rol `CLIENTE` | Reserva propia en estado `CONFIRMADA`; HTTP `201`. |
| `GET /api/reservas/mis-reservas` | JWT con rol `CLIENTE` | Historial propio, incluidas canceladas, por ID descendente. |
| `GET /api/reservas/{id}` | JWT con rol `CLIENTE` | Detalle de una reserva propia; HTTP `200`. |
| `PATCH /api/reservas/{id}/cancelar` | JWT con rol `CLIENTE` | Cancela una reserva propia confirmada; HTTP `200`. |

Cotización y registro reciben únicamente estos datos de negocio:

```json
{
  "vehiculoId": 1,
  "fechaInicio": "2027-01-10",
  "fechaFin": "2027-01-13"
}
```

El ID debe corresponder a un vehículo activo. Usar fechas actuales o futuras:
el inicio se compara con el día actual de `America/Lima`, con independencia de
la zona horaria del equipo. El final debe ser estrictamente posterior al inicio.
Los periodos son `[inicio, fin)`: del 10 al 13 se cobran tres días; otra reserva
puede empezar el 13. Solo las reservas `CONFIRMADAS` bloquean disponibilidad:

```text
inicioExistente < finSolicitado AND finExistente > inicioSolicitado
```

La tarifa se obtiene de MySQL y el importe se calcula con `BigDecimal`. Valores
adicionales como `usuarioId`, `precioDiario`, `total` o `estado` no determinan
el propietario, importe ni estado: se utiliza la identidad JWT y los datos del
servidor. La tarifa aplicada y el total quedan guardados en la reserva aunque
cambie el precio del catálogo. La respuesta solo incluye datos de la reserva y
del vehículo; no expone la entidad usuario ni su hash.

Cotizar no registra ni bloquea un periodo para el cliente. El registro vuelve a
comprobar fechas, vehículo y disponibilidad dentro de una transacción con
`READ_COMMITTED` y bloqueo pesimista exclusivo del vehículo, mantenido hasta el
commit. Las solicitudes sobre el mismo vehículo se serializan durante esa operación;
dos periodos superpuestos no pueden quedar confirmados por estos endpoints.

Se permite cancelar mientras la fecha de inicio sea hoy o futura, según Lima.
La cancelación conserva la reserva y cambia su estado a `CANCELADA`, liberando
disponibilidad. Volver a cancelarla o cancelar una reserva cuyo inicio ya pasó
devuelve `409`. La cancelación también bloquea la reserva para evitar cambios simultáneos.

Errores: `400` para fechas/datos inválidos o importes fuera de rango; `401` sin
JWT válido; `403` para un usuario autenticado sin rol `CLIENTE`; `404` para un
vehículo inexistente/inactivo o una reserva inexistente/ajena; `409` para periodos
ocupados, cancelaciones no permitidas o conflictos de bloqueo. Las reservas
ajenas se tratan como no encontradas para no revelar su existencia. Un administrador
no puede usar estas rutas como cliente; dispone de rutas administrativas independientes.

Ejemplo PowerShell, después del login del apartado de autenticación:

```powershell
$hoyLima = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'America/Lima').Date
$solicitud = @{
    vehiculoId = 1 # Elegir un ID del catálogo.
    fechaInicio = $hoyLima.AddDays(10).ToString('yyyy-MM-dd')
    fechaFin = $hoyLima.AddDays(13).ToString('yyyy-MM-dd')
} | ConvertTo-Json
$headers = @{ Authorization = "Bearer $($login.token)" }
Invoke-RestMethod 'http://localhost:8080/api/reservas/cotizar' -Method Post `
    -ContentType 'application/json' -Body $solicitud
$reserva = Invoke-RestMethod 'http://localhost:8080/api/reservas' -Method Post `
    -Headers $headers -ContentType 'application/json' -Body $solicitud
Invoke-RestMethod 'http://localhost:8080/api/reservas/mis-reservas' -Headers $headers
Invoke-RestMethod "http://localhost:8080/api/reservas/$($reserva.id)" -Headers $headers
Invoke-RestMethod "http://localhost:8080/api/reservas/$($reserva.id)/cancelar" `
    -Method Patch -Headers $headers
```

### Pruebas del backend

Desde `backend/`, en Windows:

```powershell
.\mvnw.cmd --batch-mode --no-transfer-progress verify
```

En Linux o macOS:

```sh
sh ./mvnw --batch-mode --no-transfer-progress verify
```

Las pruebas activan explícitamente el perfil `test`, con H2 en memoria y
`ddl-auto=create-drop`; no necesitan Docker, MySQL ni `.env`. H2 solo está en el
classpath de pruebas y no se incluye como base de datos de la aplicación.

Se verifican `/api/health`, listado y detalle del catálogo, filtros, respuestas
`400`/`404`, exclusión de inactivos, imágenes, carga de datos sin duplicados,
relaciones persistidas, precisión monetaria, validación y unicidad de placas.
`verify` también empaqueta el backend. Los tests de persistencia revierten sus cambios.
Se añaden pruebas de registro, login y perfil, BCrypt, validación y correo duplicado,
usuarios inactivos, JWT alterado/expirado, permisos por rol, CORS e inicialización
del administrador. El perfil de pruebas usa una clave JWT pública exclusiva para
tests y una base H2 independiente por contexto; no necesita secretos de CI.
`ReservaEndpointTest` cubre cotización, registro, identidad JWT, tarifas aplicadas,
fechas, vehículos, solapamientos, periodos consecutivos, cancelación, propiedad,
roles y dos solicitudes HTTP concurrentes (una `201` y otra `409`, con una sola
reserva persistida). Su reloj fijo verifica también el límite entre el día UTC
y el día de Lima. Las pruebas anteriores permanecen sin modificaciones.

## Frontend: ejecución local e integración

Las pantallas se encuentran directamente en `public/`, con enlaces relativos
compatibles con una subruta de proyecto de GitHub Pages:

- `index.html`: presentación, destacados de la API, beneficios y navegación.
- `catalogo.html`: catálogo real con filtros por marca, categoría y precio.
- `registro.html` y `login.html`: registro e inicio de sesión.
- `perfil.html`: datos de la identidad autenticada y cierre de sesión.
- `reservar.html`: selección de vehículo y fechas, cotización pública y confirmación.
- `mis-reservas.html`: historial, detalle y cancelación con confirmación previa.
- `administracion.html`: dashboard y gestión de vehículos, usuarios y reservas para ADMIN.
- `creditos.html`: autoría y licencias de las fotografías.

Bootstrap 5.3.8, Bootstrap Icons 1.13.1 y sus fuentes se sirven desde `public/vendor/`.
Sus licencias MIT están incluidas. La interfaz no requiere CDN ni npm para funcionar.
`styles.css` añade la identidad visual y ajustes de presentación; el diseño adaptable
utiliza la rejilla y componentes de Bootstrap.

### Iniciar MySQL, backend y frontend

En una terminal PowerShell, desde la raíz, con `.env` ya configurado:

```powershell
docker compose up -d --wait mysql
Get-Content .env | ForEach-Object {
    if ($_ -match '^([A-Z_][A-Z0-9_]*)=(.*)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
    }
}
$env:CORS_ALLOWED_ORIGINS = 'http://localhost:5500,http://127.0.0.1:5500'
cd backend
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080'
```

La integración local del frontend utiliza **18080** para evitar conflictos con
otros servicios en 8080. Los ejemplos de API de los apartados anteriores usan
el puerto predeterminado del backend (8080); sustituirlo por 18080 en este modo.
También puede ejecutarse el JAR generado por `verify` con `--server.port=18080`.

En otra terminal, desde la raíz:

```powershell
python tests/serve-frontend.py
```

Abrir `http://127.0.0.1:5500/`. El servidor auxiliar también sirve
`http://127.0.0.1:5500/noir/` para verificar las rutas de proyecto.
Como alternativa, `python -m http.server 5500 --bind 127.0.0.1 --directory public`
sirve la raíz. Usar HTTP; abrir los HTML mediante `file://` no permite la integración
con módulos JavaScript y la API. Detener cada servidor con `Ctrl+C`.

### Configuración de la API y sesiones

`public/js/config.js` es el único punto para configurar el backend:

- Local: `LOCAL_BACKEND_PORT = 18080`; cambiarlo si se usa otro puerto.
- GitHub Pages: establecer `BACKEND_URL` en la URL HTTPS real del backend seguida
  de `/api`, y autorizar el origen de Pages en `CORS_ALLOWED_ORIGINS` del backend.
  Sin esta configuración, Pages muestra un error de conexión explicativo; no hay
  datos simulados ni una URL de producción inventada.
- Docker: utiliza `/api` del mismo origen automáticamente. El servidor estático
  independiente en el puerto 5500 conserva el backend local en 18080.
  Para otro puerto independiente, configurar `BACKEND_URL` en este archivo.
  En Azure, el proxy también conservará `/api`; el despliegue sigue pendiente.

`api.js` centraliza las peticiones, tiempos de espera y errores HTTP. `session.js`
guarda solo el JWT y su expiración en `sessionStorage`, envía el token en
`Authorization: Bearer` y lo elimina al cerrar sesión o expirar. El perfil y rol
se consultan al servidor; las restricciones reales siguen en Spring Security.
No se guardan contraseñas ni se utiliza `localStorage` para datos del sistema.
El inicio de sesión conserva vehículo y fechas de una cotización pública y exige
volver a cotizar antes de confirmar. Cambiar los datos invalida la cotización.
Los datos externos se insertan con nodos DOM y `textContent`; `innerHTML` se usa
únicamente para las plantillas estáticas de navbar y footer.

### Prueba de navegador con servicios reales

Requiere Node.js, MySQL, backend y frontend locales en ejecución. Playwright es
una herramienta de pruebas opcional, no una dependencia de la aplicación:

```powershell
npm.cmd ci
node node_modules/playwright/cli.js install chromium
Remove-Item Env:PLAYWRIGHT_MODULE -ErrorAction SilentlyContinue
$env:PREFIX_URL = 'http://127.0.0.1:5500/noir'
node tests/frontend.e2e.cjs
```

La prueba crea una cuenta local con correo `navegador-<UUID>@example.test`, registra
y cancela una reserva real. No imprime ni guarda su contraseña o JWT. Los IDs de
los datos de prueba quedan en `backend/target/frontend-fixtures.json`, ignorado por
Git, para permitir su identificación y limpieza posterior. No ejecutar contra
una base de producción. Si `ADMIN_CORREO` y `ADMIN_PASSWORD` están cargados en la
terminal, también verifica la navegación de administrador; de lo contrario omite
esa comprobación. Admite `FRONTEND_URL` y `API_URL` para otros puertos.

Se comprueban el flujo completo, filtros, imágenes locales, errores de red,
sesión expirada/JWT inválido, confirmación antes de cancelar y ausencia de
desbordamiento horizontal en 390, 768 y 1440 píxeles. Las capturas se generan en
`backend/target/frontend-*.png`. La simulación de error de transporte no reemplaza
los datos de la API. La subruta local verifica enlaces y recursos; no sustituye
un despliegue y prueba reales en GitHub Pages o Azure.

## Panel administrativo (etapa 6)

Iniciar MySQL, backend y frontend como se indica arriba. Iniciar sesión con el
administrador configurado mediante variables de entorno; se redirige al dashboard
en `administracion.html`. La barra lateral permite ir a Dashboard, Vehículos,
Usuarios, Reservas, Mi perfil y Cerrar sesión. En móvil se abre con el botón de menú.

Todos los endpoints siguientes requieren `Authorization: Bearer <JWT>` y rol ADMIN:

| Método | Endpoint | Función |
|---|---|---|
| GET | `/api/admin/dashboard` | Totales de vehículos, activos, clientes, confirmadas, canceladas y cinco reservas recientes. |
| GET | `/api/admin/vehiculos` | Todos los vehículos, incluidos inactivos. |
| POST | `/api/admin/vehiculos` | Registrar un vehículo activo. |
| PUT | `/api/admin/vehiculos/{id}` | Editar datos, tarifa e imagen; conserva su estado. |
| PATCH | `/api/admin/vehiculos/{id}/estado` | Activar o desactivar con `{"activo":true}` o `false`. |
| GET | `/api/admin/usuarios` | Listar usuarios sin contraseñas ni hashes. |
| GET | `/api/admin/usuarios/{id}` | Consultar datos de un usuario. |
| PATCH | `/api/admin/usuarios/{id}/estado` | Activar o desactivar una cuenta. |
| GET | `/api/admin/reservas` | Listar reservas con datos de cliente y vehículo. |
| GET | `/api/admin/reservas/{id}` | Consultar cualquier reserva. |
| PATCH | `/api/admin/reservas/{id}/cancelar` | Cancelar aplicando las mismas reglas del módulo de reservas. |

El dashboard consulta conteos de la base de datos. Las cinco reservas recientes se
ordenan por ID descendente. Las tablas consultan la API y filtran en el navegador
para mantener sencilla la implementación del proyecto: vehículos por marca/modelo/placa,
categoría y estado; usuarios por nombre/correo, rol y estado; reservas por cliente,
correo, vehículo o ID y estado. No se usan datos simulados ni almacenamiento local.

Registro/edición de vehículo recibe `marca`, `modelo`, `categoria` (`Sedán`, `SUV`,
`Pickup`), `placa`, `precioDiario`, `transmision` (`Manual`, `Automática`) e `imagen`.
Se validan campos obligatorios, longitud, precio positivo con dos decimales y placa
única ignorando mayúsculas. Las placas nuevas se guardan en mayúsculas.

La imagen puede ser una de las nueve rutas locales `img/vehiculos/<modelo>.jpg`
presentadas en el selector, o una URL HTTPS con host válido y sin credenciales.
El backend no descarga la URL: la carga el navegador y muestra una ilustración
alternativa local si falla. Utilizar imágenes con permiso de uso. El catálogo
del cliente respeta la imagen configurada; los datos antiguos mantienen su foto
por asociación de modelo. No se añade subida de archivos.

Los cambios de estado y las cancelaciones requieren confirmación. Desactivar un
vehículo impide reservas nuevas, sin borrar su historial ni cancelar automáticamente
las existentes. Editar su tarifa no modifica los importes ya guardados en reservas.
Los cambios del vehículo utilizan el bloqueo existente del registro de reservas.

No puede desactivarse la cuenta propia ni el último administrador activo. Los
cambios de estado de administradores se serializan mediante bloqueo para conservar
esa protección. No hay eliminación de usuarios, cambio de rol ni de contraseña.
Los usuarios inactivos no pueden reutilizar JWT existentes, por el filtro de autenticación.

La cancelación administrativa reutiliza `ReservaService`: solo reservas confirmadas
con inicio hoy o futuro según America/Lima. Conserva historial y libera disponibilidad.
No se añaden alquileres, devoluciones, pagos, multas ni reportes descargables.

Errores: `400` datos inválidos; `401` sin autenticación válida; `403` sin rol ADMIN;
`404` recurso inexistente; `409` placa duplicada, protección de administrador o
cancelación no permitida. La comprobación del rol se realiza en Spring Security;
el ocultamiento o redireccionamiento del frontend no sustituye esa autorización.

### Pruebas administrativas

`AdminEndpointTest` añade 14 pruebas con H2 a las 39 anteriores. Ejecutar desde `backend/`:

```powershell
.\mvnw.cmd --batch-mode --no-transfer-progress test
```

Para el flujo administrativo real con Playwright, con servicios iniciados y las
variables `ADMIN_CORREO` y `ADMIN_PASSWORD` cargadas en la terminal:

```powershell
Remove-Item Env:PLAYWRIGHT_MODULE -ErrorAction SilentlyContinue
node tests/admin.e2e.cjs
```

La instalación fijada de Playwright se describe en el apartado de pruebas del
frontend. El test verifica login administrativo, dashboard, registro/edición/estado
de un vehículo temporal, fotografía alternativa, búsqueda y estado de un cliente,
protección de la cuenta propia, detalle y cancelación de una reserva y conteos
actualizados. También comprueba rechazos `401`/`403`, sesión expirada y los anchos
390, 768 y 1440 px. Guarda capturas `backend/target/admin-*.png` e IDs de datos
temporales en `backend/target/admin-fixtures.json`, sin contraseñas ni tokens.
Usar únicamente una base local de pruebas y limpiar esos datos identificados al terminar.
La prueba anterior `tests/frontend.e2e.cjs` conserva el recorrido del cliente y
ahora comprueba la entrada ADMIN al dashboard real.

### Pruebas Java originales

Desde la raíz del repositorio, ejecutar en orden:

```sh
javac -d out src/Reserva.java
javac -cp out -d out test/ReservaTest.java
java -ea -cp out ReservaTest
```

Los workflows de CI y QA usan Java 21 y ejecutan tanto estas pruebas originales
como las del backend. Los despliegues de GitHub Pages y GHCR se conservan.

Los archivos `.env`, configuraciones locales sensibles y archivos compilados están
excluidos de Git. No guardar contraseñas, tokens ni claves en archivos versionados.

## Sistema completo con Docker Compose (etapa 7.1)

La ejecución recomendada utiliza `navegador → frontend (Nginx:80) → backend
(Java 21:8080) → mysql (3306)`. Los tres servicios comparten la red de Compose;
solo el frontend publica un puerto en `127.0.0.1`. No requiere Java, Maven ni
Python instalados en el anfitrión. Requiere Docker Desktop con contenedores Linux
 y Docker Compose. Java 21 y Node.js solo son necesarios para las pruebas locales.

Copiar `.env.example` a `.env` **solo si no existe** y completar contraseñas y
`JWT_SECRET` como se describe arriba. Mantener las credenciales existentes si ya
hay datos. Compose no copia `.env` a las imágenes: inyecta las variables necesarias
al ejecutar los contenedores. No compartir la salida de `docker compose config`
sin `--quiet`, porque contiene los valores resueltos.

- `FRONTEND_PORT`: 8080 por defecto; usar 8081 si está ocupado. No detener servicios
  ajenos. En esta máquina se utiliza 8081.
- `BACKEND_URL` en `.env`: destino interno de Nginx, por defecto
  `http://backend:8080`, sin barra final ni `/api`. Es distinto de la constante
  JavaScript del mismo nombre. La imagen oficial de Nginx genera su configuración
  desde `nginx/default.conf` al arrancar. En un futuro despliegue podrá indicarse
  la dirección HTTP/HTTPS real del backend sin reconstruir el frontend.
- Compose fija `DB_HOST=mysql` y `DB_PORT=3306` dentro de la red; los valores locales
  de `.env` no se usan para conectar contenedores con MySQL.
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `JWT_SECRET`,
  `JWT_EXPIRATION_SECONDS`, `CORS_ALLOWED_ORIGINS`, `DEMO_DATA_ENABLED` y las
  variables `ADMIN_*` conservan su función. Se utiliza el perfil `dev`, con
  `ddl-auto=update` y administrador inicial opcional sin duplicación.
- Las llamadas del navegador pasan por el mismo origen, por lo que no requieren
  CORS. Nginx reemplaza las cabeceras reenviadas y Spring las interpreta mediante
  `SERVER_FORWARD_HEADERS_STRATEGY=framework` para conservar el host, puerto y
  protocolo públicos. El backend permanece accesible solo en la red de Compose.
  Para un frontend independiente, autorizar su origen explícitamente.

### Volumen y ejecución

Se conserva el volumen externo **`noir-reservas_mysql_data`**, ya existente. No se
renombra ni se inicializa una base nueva. En una instalación realmente nueva,
crear primero el volumen vacío con `docker volume create noir-reservas_mysql_data`.
En esta instalación no hace falta. Nunca eliminarlo ni usar `down -v`.

```powershell
docker volume inspect noir-reservas_mysql_data
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
docker compose images
```

Acceder a `http://localhost:8080/` o al puerto elegido; aquí:
`http://127.0.0.1:8081/`. Salud mediante `http://127.0.0.1:8081/api/health`.
El panel está en `/administracion.html`, con el administrador existente.
Compose crea `noir-reservas-frontend-1`, `noir-reservas-backend-1` y
`noir-reservas-mysql-1` al ejecutarse desde este repositorio. Espera a MySQL
saludable antes del backend y al backend saludable antes de Nginx. Los tres tienen
healthcheck y política `unless-stopped`.

```powershell
docker compose logs --tail 100 frontend backend mysql
docker compose logs -f backend
docker compose stop
# Iniciar sin reconstruir:
docker compose up -d --wait
# Recrear contenedores conservando el volumen:
docker compose up -d --force-recreate --wait
# Retirar contenedores y red conservando el volumen externo:
docker compose down
```

Las imágenes locales son `noir-frontend:local` (Nginx Alpine) y
`noir-backend:local` (compilación con JDK 21/Maven Wrapper; ejecución con JRE 21
Alpine y usuario `noir`). `docker compose build` permite construir sin iniciar.
Los `.dockerignore` limitan el contexto a archivos necesarios y excluyen secretos
 y compilados. No se publican imágenes ni se despliega Azure en esta etapa.
El backend no publica 8080 ni MySQL 3306 al equipo anfitrión.

Las instrucciones anteriores de ejecución independiente del backend y Python
son alternativas de desarrollo. Para conectar el backend del anfitrión a este
MySQL, hace falta publicar explícitamente MySQL mediante un override local;
Compose ya no lo publica por defecto. Por ejemplo, en un archivo temporal fuera
del repositorio, combinar `compose.yaml` con este contenido usando `-f`:

```yaml
services:
  mysql:
    ports:
      - "127.0.0.1:3306:3306"
```

### Pruebas contra Docker

Ejecutar las 53 pruebas H2 desde `backend/` con
`./mvnw.cmd --batch-mode --no-transfer-progress test` (o `./mvnw` en Linux).
Las pruebas Java originales mantienen los comandos del apartado anterior.
Estas pruebas no necesitan exponer MySQL.

Con Playwright instalado como se indica arriba, cargar `ADMIN_CORREO` y
`ADMIN_PASSWORD` desde el `.env` local sin imprimirlos, y ejecutar desde la raíz:

```powershell
Get-Content .env | ForEach-Object {
    if ($_ -match '^([A-Z_][A-Z0-9_]*)=(.*)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
    }
}
Remove-Item Env:PLAYWRIGHT_MODULE -ErrorAction SilentlyContinue
$env:FRONTEND_URL = 'http://127.0.0.1:8081'
$env:API_URL = "$env:FRONTEND_URL/api"
Remove-Item Env:PREFIX_URL -ErrorAction SilentlyContinue
node tests/frontend.e2e.cjs
# Limpiar únicamente los IDs de frontend-fixtures.json antes de continuar.
node tests/admin.e2e.cjs
# Limpiar únicamente los IDs de admin-fixtures.json al finalizar.
```

La limpieza debe eliminar primero las reservas temporales, después sus usuarios y,
para la suite administrativa, sus vehículos. Utilizar exclusivamente los IDs
registrados en `backend/target/*-fixtures.json`, sin vaciar tablas ni usar criterios
amplios. Ejecutar SQL con `docker compose exec -T mysql` y las credenciales del
contenedor, nunca escribirlas en el repositorio. Los archivos de fixtures y las
capturas siguen excluidos de Git. Las suites prueban la API real a través de Nginx.


## GitHub Actions y GHCR (etapa 7.2)

Se mantienen exactamente los cuatro workflows. No se ejecutan secuencialmente por
su nombre: las dependencias se declaran expresamente con `needs`.

| Archivo | Evento | Comprobaciones o publicación |
|---|---|---|
| `ci.yml` — Integración Continua | Push a `develop` y PR hacia `develop` | Java original, backend con Java 21/Maven Wrapper/perfil `test` H2 y sintaxis de todos los módulos propios en `public/js/`. Caché Maven. |
| `qa.yml` — Control de Calidad | PR hacia `main` y llamada reutilizable `workflow_call` | Pruebas Java originales, 53 pruebas del backend, sintaxis JavaScript, `npm ci`, Chromium, Compose, construcción de ambas imágenes, salud por Nginx y ambas suites E2E. |
| `cd.yml` — Despliegue a Producción | Push a `main` | Llama a QA para ese commit; solo después prepara el frontend con `PUBLIC_API_URL` y despliega Pages. |
| `cd-docker.yml` — Despliegue Continuo con Docker | Push a `main` | Llama a QA para ese commit; solo después construye y publica frontend y backend mediante Buildx en GHCR. |

Pages y GHCR incluyen cada uno su propio job `validate`, que reutiliza `qa.yml`
del mismo commit, seguido por jobs con `needs: validate`. Un fallo impide publicar.
No se supone que el QA de una PR equivalga al resultado del commit finalmente
integrado ni que dos workflows separados terminen en un orden determinado.
Esta solución repite QA en ambos workflows de publicación para mantener sencillas
las dependencias y comprobar también los pushes directos a `main`.
Los despliegues Pages usan concurrencia; las publicaciones GHCR se serializan.

El flujo previsto es `feature/* → PR a develop → CI → PR a main → QA → main`.
Configurar reglas de protección/rulesets que exijan PR y las comprobaciones
`build` para `develop` y `qa` para `main`, según sus nombres visibles en Actions.
La configuración de estas reglas es manual y no se modifica desde este repositorio.

### Entorno reproducible y temporal de QA

Los runners usan Ubuntu 24.04 y Java 21. `.node-version` fija Node.js **24.15.0**;
`package.json` y `package-lock.json` fijan Playwright **1.65.2** y sus dependencias.
Chromium queda asociado a esa versión de Playwright (revisión **1255**,
**159.0.8154.6**). Instalar con `npm ci` y
`npx --no-install playwright install --with-deps chromium` en Linux; en Windows
usar `node node_modules/playwright/cli.js install chromium`.
No se usan versiones npm flotantes ni dependencias de producción del frontend.

`tests/ci/prepare-env.cjs` genera contraseñas, secreto JWT y administrador
exclusivos, guarda el entorno ignorado `backend/target/qa/.env` y enmascara los
secretos al ejecutarse en Actions. No necesita secrets personales de GitHub.
El backend de pruebas usa H2; las suites E2E usan MySQL real del runner.

Cada ejecución usa el proyecto `noir-ci-<run_id>-<run_attempt>` y el override
`tests/ci/compose.override.yaml`. Sus imágenes y volumen llevan ese prefijo;
el volumen es `<proyecto>_mysql_data`. **No se utiliza el volumen local
`noir-reservas_mysql_data` ni se reemplazan las etiquetas `noir-*:local`.**
Las pruebas E2E se ejecutan secuencialmente contra el frontend de Compose y su
proxy `/api`, con `FRONTEND_URL`, `API_URL`, `ADMIN_CORREO` y `ADMIN_PASSWORD`
generados para esa ejecución. Los fixtures viven solo en esa base temporal.
El último paso con `if: always()` retira los contenedores de ese proyecto y
elimina únicamente su volumen temporal, incluso si alguna prueba falla.

Cuando falla QA, se conservan durante siete días los informes de texto de
Surefire, capturas PNG y logs saneados de Compose. `collect-artifacts.cjs`
reemplaza los secretos temporales y JWT; no incluye `.env`, fixtures, JAR,
trazas HTTP ni un `docker inspect/config` completo. No subir `backend/target/`
completo como artefacto.

Comprobaciones rápidas reproducibles desde la raíz:

```powershell
npm.cmd ci
npm.cmd run check:js
javac -d out src/Reserva.java
javac -cp out -d out test/ReservaTest.java
java -ea -cp out ReservaTest
Push-Location backend
.\mvnw.cmd --batch-mode --no-transfer-progress '-Dspring.profiles.active=test' verify
Pop-Location
```

Para reproducir el entorno aislado de QA, usar una terminal nueva sin variables
DB/JWT/ADMIN personales cargadas, un puerto libre y un nombre exclusivo. Con Docker
 y Node configurados, después de instalar Chromium:

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:COMPOSE_PROJECT_NAME = 'noir-ci-local-' + (Get-Date -Format yyyyMMddHHmmss)
$env:FRONTEND_PORT = '18081'
node tests/ci/prepare-env.cjs
$compose = @('--env-file', 'backend/target/qa/.env', '-f', 'compose.yaml', '-f', 'tests/ci/compose.override.yaml')
try {
    docker compose @compose config --quiet
    docker volume create "${env:COMPOSE_PROJECT_NAME}_mysql_data"
    docker compose @compose up -d --build --wait --wait-timeout 180
    $qa = ConvertFrom-StringData (Get-Content backend/target/qa/.env -Raw)
    $env:ADMIN_CORREO = $qa.ADMIN_CORREO
    $env:ADMIN_PASSWORD = $qa.ADMIN_PASSWORD
    $env:FRONTEND_URL = "http://127.0.0.1:$env:FRONTEND_PORT"
    $env:API_URL = "$env:FRONTEND_URL/api"
    Remove-Item Env:PLAYWRIGHT_MODULE, Env:PREFIX_URL -ErrorAction SilentlyContinue
    Invoke-RestMethod "$env:API_URL/health"
    npm.cmd run test:e2e:cliente
    npm.cmd run test:e2e:admin
} finally {
    docker compose @compose down --remove-orphans
    docker volume rm "${env:COMPOSE_PROJECT_NAME}_mysql_data"
}
```

Ejecutar la limpieza del ejemplo solo para el proyecto temporal recién creado.
No aplicar estos comandos al proyecto o volumen de desarrollo. Las instrucciones
anteriores para probar el sistema de 8081 con sus datos existentes siguen siendo
una alternativa: en ese caso limpiar exclusivamente los IDs de los fixtures.

### Variables y permisos de GitHub

En Settings → Actions → General, habilitar los workflows. El checkout y las
validaciones requieren `contents: read`; solo el job publicador de GHCR recibe
`packages: write`. Se autentica con `secrets.GITHUB_TOKEN`, que GitHub proporciona
automáticamente; no crear PAT ni copiar credenciales locales al repositorio.
Si los paquetes ya existen, permitir acceso de Actions del repositorio `noir`
y comprobar que estén vinculados al repositorio.

Para Pages, seleccionar **GitHub Actions** como fuente en Settings → Pages y
permitir el entorno `github-pages`. El job preparador recibe `pages: read`; el
despliegue recibe `pages: write` e `id-token: write`.

Crear en Settings → Secrets and variables → Actions → **Variables** la variable
**`PUBLIC_API_URL`**, solo cuando exista la dirección HTTPS real del backend,
incluyendo `/api` al final, sin credenciales, parámetros ni fragmento.
Es una dirección pública, no un secreto. No hay ninguna URL de backend de
producción inventada ni configurada en este repositorio.

Si la variable falta o no cumple esas condiciones, la preparación de Pages falla
con un mensaje explícito y no publica un frontend apuntando a localhost.
`prepare-pages.cjs` copia `public/` a `backend/target/pages/` e inyecta la URL
únicamente en esa copia. Conserva los archivos originales para Docker y ejecución
local. La API pública deberá aceptar el origen `https://lgonzalo23.github.io` en
`CORS_ALLOWED_ORIGINS`, sin incluir `/noir`.

El remoto verificado es `https://github.com/lgonzalo23/noir.git`: la ruta esperada
de Pages es **`https://lgonzalo23.github.io/noir/`**, no `/noir-reservas/`.
Los enlaces y recursos conservan rutas relativas. El servidor auxiliar local
sirve `/noir/` para comprobar esa subruta. Esta dirección esperada no implica que
se haya desplegado ni que exista ya un backend público funcional.

### Imágenes previstas en GHCR

Después de aprobar QA del mismo commit, la matriz publica:

- `ghcr.io/lgonzalo23/noir/frontend-app:latest`
- `ghcr.io/lgonzalo23/noir/backend-app:latest`
- Las mismas imágenes con etiqueta `sha-<SHA completo del commit>`.

`latest` avanza con las publicaciones; la etiqueta SHA permite identificar la
versión exacta del código. Se añaden metadatos OCI de origen, revisión y versión,
y caché Buildx separada por imagen. El contexto del frontend es la raíz y el del
backend es `backend/`; sus `.dockerignore` excluyen secretos y archivos ajenos.
No se pasan contraseñas, JWT ni archivos `.env` como argumentos de construcción.

Comandos **futuros**, cuando esas imágenes realmente se hayan publicado:

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:latest
docker pull ghcr.io/lgonzalo23/noir/backend-app:latest
# Para una versión concreta, sustituir latest por sha-<SHA completo>.
```

Si los paquetes son privados, la descarga requerirá autenticación con permiso de
lectura de paquetes; elegir su visibilidad y permisos en GitHub al publicarlos.
La preparación de estos workflows no publica imágenes, ejecuta despliegues,
crea PR ni modifica ramas remotas. La validación local no sustituye una ejecución
real de Actions: permisos de GHCR/Pages, cachés del runner y disponibilidad del
backend público se confirmarán en sus etapas correspondientes.

Referencias oficiales: [workflows reutilizables](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows),
[Playwright en CI](https://playwright.dev/docs/ci) y
[Docker Build Push Action](https://github.com/docker/build-push-action).

## Distribución desde GHCR (etapa 8.8)

Esta alternativa ejecuta Noir con las imágenes públicas ya publicadas, **sin
compilar ni reconstruir el frontend o backend**. Solo requiere Docker Desktop
(contenedores Linux), Docker Compose, `compose.ghcr.yaml` y la configuración local
`.env.ghcr`. No requiere Java, Maven, Node.js ni el resto del código fuente para
utilizar la aplicación. Node.js y Playwright son necesarios únicamente para las
pruebas E2E opcionales.

| Entorno | Archivo Compose | Proyecto / red | Volumen MySQL | Acceso |
|---|---|---|---|---|
| Desarrollo | `compose.yaml` | `noir-reservas` / `noir-reservas_default` | `noir-reservas_mysql_data` externo existente | `http://localhost:8081/` en esta máquina |
| Distribución GHCR | `compose.ghcr.yaml` | `noir-ghcr` / `noir-ghcr_default` | `noir-ghcr_mysql_data`, independiente | `http://localhost:8082/` |

La distribución no contiene instrucciones `build`. Solo el frontend publica
`127.0.0.1:8082 → 80`; backend y MySQL usan 8080 y 3306 dentro de su propia red.
Nginx conserva las rutas `/api/` y las reenvía al backend de este proyecto.
El perfil `dev` conserva el esquema de desarrollo con `ddl-auto=update`, carga
los nueve vehículos y crea el administrador inicial configurado sin duplicarlo.
Este entorno de demostración local no sustituye una configuración de producción.

### Configuración independiente

Comprobar primero que 8082 esté libre. Trabajar en una terminal sin variables
DB/JWT/ADMIN personales cargadas, porque las variables de la terminal tienen
prioridad sobre los archivos de entorno de Compose. No usar `.env` ni copiar sus
credenciales. No establecer otro `COMPOSE_PROJECT_NAME` ni combinar este archivo
con el Compose de desarrollo.

```powershell
# Solo si todavía no existe:
if (-not (Test-Path .env.ghcr)) { Copy-Item .env.ghcr.example .env.ghcr }
```

Completar `.env.ghcr` con `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `JWT_SECRET` y
`ADMIN_PASSWORD` independientes. Usar contraseñas aleatorias diferentes y un JWT
Base64 de al menos 32 bytes aleatorios. Mantener `ADMIN_ENABLED=true`, completar
`ADMIN_CORREO` y conservar `DEMO_DATA_ENABLED=true` para esta demostración.
Los valores de ejemplo no son credenciales reales. `.env.ghcr` está excluido por
las reglas `.env.*` de `.gitignore`; `.env.ghcr.example` sí se versiona.

Comprobación opcional de la exclusión:

```sh
git check-ignore .env.ghcr
```

No imprimir ni compartir `docker compose config` completo: contiene las variables
resueltas. Usar siempre `config --quiet`. Las credenciales de inicialización de
MySQL no cambian las de una base ya existente al editar el archivo de entorno.

### Descargar e iniciar sin reconstrucción

Las imágenes son públicas y no requieren `docker login` para descargarlas:

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:latest
docker pull ghcr.io/lgonzalo23/noir/backend-app:latest
docker pull mysql:8.4
docker compose --env-file .env.ghcr -f compose.ghcr.yaml config --quiet
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --wait --wait-timeout 180
```

`--pull never` demuestra la ejecución con imágenes previamente descargadas; si
falta alguna, descargarla explícitamente antes. No ejecutar `--build`.
El nombre de proyecto declarado es `noir-ghcr`; Compose crea:

- `noir-ghcr-frontend-1` y `noir-ghcr-backend-1`, con imágenes GHCR.
- `noir-ghcr-mysql-1`, con `mysql:8.4`.
- Red `noir-ghcr_default` y volumen `noir-ghcr_mysql_data`.

Acceder a **`http://localhost:8082/`**. El panel administrativo está en
`http://localhost:8082/administracion.html`, usando el correo y la contraseña
que se configuraron exclusivamente en `.env.ghcr`.

```sh
docker compose --env-file .env.ghcr -f compose.ghcr.yaml ps
docker compose --env-file .env.ghcr -f compose.ghcr.yaml images
docker compose --env-file .env.ghcr -f compose.ghcr.yaml logs --tail 100 frontend backend mysql
```

Salud desde PowerShell:

```powershell
Invoke-RestMethod http://localhost:8082/api/health
Invoke-RestMethod http://localhost:8082/api/vehiculos
```

Los tres servicios tienen healthcheck. Compose espera a MySQL saludable antes
del backend y al backend saludable antes de iniciar el frontend.

### Etiquetas latest y SHA

`GHCR_TAG` selecciona la misma etiqueta para ambas imágenes. `latest` puede
avanzar; para repetir una versión concreta usar la etiqueta de su commit:

```dotenv
GHCR_TAG=sha-a92c712b2437782169c394977e6ba84d448ee51c
```

Descargar esa versión antes de iniciar con `--pull never`:

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:sha-a92c712b2437782169c394977e6ba84d448ee51c
docker pull ghcr.io/lgonzalo23/noir/backend-app:sha-a92c712b2437782169c394977e6ba84d448ee51c
```

Las imágenes `latest` utilizadas en la verificación de esta etapa declaran
`org.opencontainers.image.revision=a92c712b2437782169c394977e6ba84d448ee51c`.
La selección de SHA está preparada en Compose; no implica que se hayan ejecutado
las pruebas una segunda vez con esa etiqueta. Para consultar revisión y digest:

```sh
docker image inspect ghcr.io/lgonzalo23/noir/frontend-app:latest --format '{{json .RepoDigests}} {{index .Config.Labels "org.opencontainers.image.revision"}}'
docker image inspect ghcr.io/lgonzalo23/noir/backend-app:latest --format '{{json .RepoDigests}} {{index .Config.Labels "org.opencontainers.image.revision"}}'
```

### Persistencia, recreación y detención

El volumen de distribución mantiene usuarios, vehículos y reservas al recrear
los contenedores. Estos comandos se aplican exclusivamente al proyecto GHCR:

```sh
# Recrear solo este entorno, conservando sus datos e imágenes:
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --force-recreate --wait --wait-timeout 180
# Detener sin retirar contenedores:
docker compose --env-file .env.ghcr -f compose.ghcr.yaml stop
# Volver a iniciar:
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --wait
```

No utilizar `down -v`, eliminar volúmenes ni operar sobre el proyecto original.
El entorno original en 8081 puede permanecer ejecutándose al mismo tiempo.

### Pruebas E2E contra las imágenes publicadas

Desde una copia del repositorio con Node.js de `.node-version`, instalar las
dependencias fijadas mediante `npm ci` e instalar Chromium como se indica en el
apartado de pruebas. Cargar únicamente las credenciales del nuevo administrador:

```powershell
$ghcr = ConvertFrom-StringData (Get-Content .env.ghcr -Raw)
$env:ADMIN_CORREO = $ghcr.ADMIN_CORREO
$env:ADMIN_PASSWORD = $ghcr.ADMIN_PASSWORD
$env:FRONTEND_URL = 'http://localhost:8082'
$env:API_URL = "$env:FRONTEND_URL/api"
Remove-Item Env:PLAYWRIGHT_MODULE, Env:PREFIX_URL -ErrorAction SilentlyContinue
npm.cmd run test:e2e:cliente
npm.cmd run test:e2e:admin
```

Ambas suites utilizan la API real por Nginx. Los IDs temporales se guardan en
`backend/target/frontend-fixtures.json` y `backend/target/admin-fixtures.json`.
Limpiar exclusivamente esos IDs **dentro del MySQL de `noir-ghcr`**, primero las
reservas, después los usuarios y finalmente los vehículos temporales. Ejecutar
SQL siempre con `docker compose --env-file .env.ghcr -f compose.ghcr.yaml exec`;
no usar el MySQL de desarrollo ni vaciar tablas. Las capturas y los fixtures no
se versionan. La contraseña inicial del administrador permanece en `.env.ghcr`.
