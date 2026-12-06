# Documentación técnica de Noir

[Volver al README](../README.md)

Esta guía reúne la configuración y los procedimientos de reproducción del
sistema. El objetivo académico, las funcionalidades principales y los enlaces
públicos se presentan en el README. Los comandos se ejecutan desde la raíz del
repositorio salvo que se indique otra carpeta; no incluyen credenciales reales.

- [Arquitectura](#1-arquitectura-y-archivos-de-referencia)
- [Variables y seguridad](#2-variables-de-entorno-y-seguridad)
- [Docker y GHCR](#3-instalación-con-docker)
- [Ejecución independiente](#4-ejecución-independiente-para-desarrollo)
- [Modelo y API](#5-modelo-de-datos-y-api-rest)
- [Frontend](#6-frontend-y-recursos)
- [Pruebas y automatización](#7-pruebas-y-automatización)
- [Pages y Azure](#8-github-pages-y-azure)
- [Créditos y licencias](#9-créditos-licencias-y-mantenimiento-documental)

## 1. Arquitectura y archivos de referencia

```text
Navegador → frontend HTML/JavaScript servido por Nginx → /api/ → Spring Boot → MySQL
```

En Docker el navegador utiliza `/api` del mismo origen; Nginx conserva la ruta
original y reenvía las peticiones al backend. Frontend y backend se distribuyen
como imágenes separadas. GitHub Pages sirve únicamente archivos estáticos y
consulta la API HTTPS de Azure directamente.

| Componente | Configuración real |
|---|---|
| Backend | Java 21, Spring Boot 4.2.0; paquete base `com.noir.reservas` |
| Dependencias | Spring Web MVC, Data JPA, Validation, Security, MySQL Connector y JJWT 0.13.0 |
| Compilación | Maven Wrapper 3.3.4; descarga Maven 3.9.11; no necesita Maven global |
| Frontend | Bootstrap 5.3.8 y Bootstrap Icons 1.13.1 locales en `public/vendor/` |
| Pruebas de navegador | Node.js 24.15.0 en `.node-version`; Playwright 1.65.2 en `package-lock.json` |
| Imágenes locales | `Dockerfile`: Nginx Alpine; `backend/Dockerfile`: JDK/JRE 21 Alpine multietapa |
| Seguridad de la imagen backend | Compila con Maven Wrapper y ejecuta el JAR como usuario no privilegiado `noir` |

Referencias: [pom.xml](../backend/pom.xml), [configuración Spring](../backend/src/main/resources/application.yml),
[perfil dev](../backend/src/main/resources/application-dev.yml),
[perfil test](../backend/src/test/resources/application-test.yml),
[proxy Nginx](../nginx/default.conf) y [configuración JavaScript](../public/js/config.js).

El módulo original `src/Reserva.java` y `test/ReservaTest.java` permanece separado
del backend Spring Boot. No se incorporan Flyway, OAuth2, refresh tokens,
recuperación de contraseña, pagos, devoluciones ni multas.

## 2. Variables de entorno y seguridad

### 2.1 Archivos de configuración

- Desarrollo: copiar [`.env.example`](../.env.example) a `.env` solo si no existe.
- Distribución: copiar [`.env.ghcr.example`](../.env.ghcr.example) a `.env.ghcr`
  solo si no existe; usar credenciales distintas de las de desarrollo.
- `.env` y `.env.ghcr` están ignorados por Git. Los ejemplos sí se versionan.
- Usar `CLAVE=VALOR`, sin comillas, compatible con los ejemplos PowerShell de esta guía.
- Las variables de la terminal tienen prioridad sobre el archivo de Compose;
  usar una terminal nueva al cambiar de entorno para no mezclar credenciales.

| Variable | Uso y valor de referencia |
|---|---|
| `FRONTEND_PORT` | Desarrollo: el ejemplo tiene `8080`; esta instalación usa `8081`. GHCR: `8082`. |
| `GHCR_TAG` | Solo distribución: `latest` o `sha-<SHA completo>`, para las dos imágenes. |
| `BACKEND_URL` | En Nginx de desarrollo: destino interno, por defecto `http://backend:8080`, sin `/api` ni barra final. GHCR fija ese destino dentro del Compose. |
| `DB_HOST` / `DB_PORT` | Backend fuera de Docker: `localhost` y puerto publicado de MySQL. Ambos Compose fijan internamente `mysql:3306`. |
| `DB_NAME` / `DB_USER` | Desarrollo: `noir_reservas` / `noir_app`. Distribución: `noir_ghcr` / `noir_ghcr`. No usar root para la aplicación. |
| `DB_PASSWORD` | Contraseña del usuario de aplicación; obligatoria. |
| `MYSQL_ROOT_PASSWORD` | Contraseña de administración de MySQL; obligatoria y diferente de la anterior. |
| `JWT_SECRET` | Base64 de al menos 32 bytes aleatorios; sin valor predeterminado. |
| `JWT_EXPIRATION_SECONDS` | Duración positiva del token, por defecto `3600` segundos. |
| `CORS_ALLOWED_ORIGINS` | Orígenes exactos separados por comas, sin rutas, comodines ni barra final. |
| `DEMO_DATA_ENABLED` | Carga del catálogo inicial; `true` en los ejemplos. |
| `ADMIN_ENABLED` | Habilita el administrador inicial en perfil `dev`: ejemplo local `false`, GHCR `true`. |
| `ADMIN_NOMBRE` / `ADMIN_CORREO` / `ADMIN_PASSWORD` | Identidad del administrador inicial; correo y contraseña requeridos al habilitarlo. Compose GHCR exige ambos valores. |

Variables adicionales de Spring utilizadas por Compose:
`SPRING_PROFILES_ACTIVE=dev` y `SERVER_FORWARD_HEADERS_STRATEGY=framework`.
El perfil `dev` usa Hibernate `ddl-auto=update`; el perfil `test` utiliza H2 y
`ddl-auto=create-drop`. La configuración de desarrollo no constituye una
estrategia de migraciones para producción.

Generar un secreto JWT local sin imprimirlo; añadirlo **solo si aún no existe**
en el archivo elegido, o reemplazar su línea existente evitando duplicados:

```powershell
$jwtSecret = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
Add-Content .env "JWT_SECRET=$jwtSecret"
```

En Linux/macOS puede generarse con `openssl rand -base64 32`. No reutilizar estos
secretos entre entornos ni incluirlos en comandos versionados, capturas o informes.
No compartir la salida completa de `docker compose config` o `docker inspect`;
utilizar `config --quiet` para validar sin mostrar variables resueltas.
Los `.dockerignore` de raíz y backend limitan los contextos y excluyen secretos,
compilados y archivos innecesarios.

### 2.2 Autenticación y administrador inicial

La autenticación es stateless. JWT utiliza HS256, emisor `noir-reservas`, identidad
del usuario, identificador de token y expiración. Las contraseñas se almacenan
con BCrypt; las respuestas usan DTO sin contraseña ni hash. El filtro consulta
el usuario y sus permisos en cada petición autenticada, por lo que desactivar
una cuenta impide reutilizar sus tokens.

El registro público asigna siempre `CLIENTE` y estado activo. El correo se
normaliza a minúsculas y es único. Se valida nombre, formato del correo y
contraseña de al menos 8 caracteres, con límite de 72 bytes UTF-8 por BCrypt.

En perfil `dev`, el administrador se crea únicamente si `ADMIN_ENABLED=true`.
Un administrador ya existente no se duplica, reactiva ni cambia de contraseña
por reiniciar. Si su correo pertenece a un cliente, el arranque falla sin elevar
el rol. Después de inicializarlo puede deshabilitarse el aprovisionamiento;
no se crea un administrador inicial en el perfil `test`.

No se usan cookies de sesión, HTTP Basic ni formulario de autenticación de
Spring. El navegador guarda JWT y expiración en `sessionStorage`, envía
`Authorization: Bearer <token>` y elimina la sesión local al cerrar o expirar.
No existe endpoint de logout ni revocación individual; rotar `JWT_SECRET`
invalida los tokens anteriores. Los permisos reales se comprueban en el backend.

### 2.3 CORS, proxy y frontend

CORS admite GET, POST, PUT, PATCH y OPTIONS, y cabeceras Authorization y
Content-Type, sin credenciales de cookies. El preflight se procesa antes de la
autenticación. CSRF está desactivado para el uso exclusivo de tokens explícitos.

`BACKEND_URL` de Nginx es una variable de entorno del contenedor; no debe
confundirse con la constante del mismo nombre en `public/js/config.js`:

- Servidor estático local en 5500: la configuración JavaScript utiliza la API en
  `http://localhost:18080/api`.
- Docker y frontend Azure: JavaScript utiliza `/api` del mismo origen; Nginx
  recibe el destino del backend mediante su plantilla de configuración.
- Pages: `prepare-pages.cjs` inyecta la URL HTTPS con `/api` en la copia de
  publicación, sin modificar los archivos originales. Véase la sección 8.
- Para ejecutar el servidor estático en otro puerto, revisar esa configuración;
  la detección automática del modo independiente está asociada a 5500.

Nginx conserva Authorization y configura las cabeceras de host, protocolo y
cliente reenviadas. `SERVER_FORWARD_HEADERS_STRATEGY=framework` permite a Spring
interpretarlas. Los Compose no publican el backend ni MySQL al anfitrión.

## 3. Instalación con Docker

Requisitos: Docker Desktop con contenedores Linux, Docker Compose y puertos
libres. Comprobar los servicios existentes antes de iniciar; no detener servicios
ajenos. No hacen falta Java, Maven ni Node.js para utilizar los contenedores.

### 3.1 Desarrollo desde el código

Usar `compose.yaml` y un `.env` configurado según la sección 2. Establecer
`FRONTEND_PORT=8081` para reproducir la URL local del proyecto; `8080` es el
valor por defecto del ejemplo y del Compose si no se cambia.

El volumen externo `noir-reservas_mysql_data` ya existe en esta instalación.
Solo en una instalación nueva, crearlo vacío antes del arranque:

```sh
# Solo si el volumen no existe:
docker volume create noir-reservas_mysql_data
docker compose --env-file .env -f compose.yaml config --quiet
docker compose --env-file .env -f compose.yaml up -d --build --wait
docker compose --env-file .env -f compose.yaml ps
```

El frontend utiliza `noir-frontend:local`; el backend, `noir-backend:local`.
La construcción multietapa empaqueta el JAR mediante Maven Wrapper y omite las
pruebas en el Dockerfile; CI y QA las ejecutan por separado antes de publicar.
Puede construirse sin iniciar con `docker compose --env-file .env -f compose.yaml build`.

Con el directorio local `noir-reservas` y sin sobrescribir el nombre de proyecto,
los contenedores son `noir-reservas-frontend-1`, `noir-reservas-backend-1` y
`noir-reservas-mysql-1`, en la red `noir-reservas_default`. El frontend publica
`127.0.0.1:8081 → 80`; backend y MySQL usan internamente 8080 y 3306.

```sh
docker compose --env-file .env -f compose.yaml logs --tail 100 frontend backend mysql
docker compose --env-file .env -f compose.yaml logs -f backend
docker compose --env-file .env -f compose.yaml stop
docker compose --env-file .env -f compose.yaml up -d --wait
docker compose --env-file .env -f compose.yaml up -d --force-recreate --wait
```

`docker compose --env-file .env -f compose.yaml down` retira contenedores y red
conservando el volumen externo. No utilizar `down -v` ni eliminar volúmenes.
Las credenciales de inicialización de MySQL solo se aplican al crear una base
vacía: editar `.env` no cambia contraseñas de una base existente.

### 3.2 Distribución mediante imágenes GHCR

Esta modalidad requiere únicamente Docker, `compose.ghcr.yaml` y `.env.ghcr`.
No necesita el código fuente ni reconstruir imágenes. Conservar el nombre de
proyecto `noir-ghcr` declarado en el archivo y no combinarlo con `compose.yaml`.

```powershell
if (-not (Test-Path .env.ghcr)) { Copy-Item .env.ghcr.example .env.ghcr }
```

Completar las variables de distribución con secretos independientes. Seleccionar
`GHCR_TAG=latest` o una etiqueta `sha-<SHA completo>` para ambas imágenes.
Para `latest`:

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:latest
docker pull ghcr.io/lgonzalo23/noir/backend-app:latest
docker pull mysql:8.4
docker compose --env-file .env.ghcr -f compose.ghcr.yaml config --quiet
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --wait --wait-timeout 180
docker compose --env-file .env.ghcr -f compose.ghcr.yaml ps
```

Las imágenes son públicas. `--pull never` utiliza exclusivamente las imágenes
ya descargadas; si falta alguna, descargarla antes. No ejecutar `--build`.
Para una versión concreta, por ejemplo la verificada durante la etapa 8.8:

```dotenv
GHCR_TAG=sha-a92c712b2437782169c394977e6ba84d448ee51c
```

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:sha-a92c712b2437782169c394977e6ba84d448ee51c
docker pull ghcr.io/lgonzalo23/noir/backend-app:sha-a92c712b2437782169c394977e6ba84d448ee51c
```

Cambiar `.env.ghcr` a esa etiqueta antes del arranque. `latest` puede avanzar;
la etiqueta SHA identifica el código de una publicación. La ejecución de la
etapa 8.8 usó `latest` con revisión OCI de ese commit; la selección SHA se validó
en configuración, sin repetir las suites con esa etiqueta.

| Recurso de distribución | Nombre o acceso |
|---|---|
| Contenedores | `noir-ghcr-frontend-1`, `noir-ghcr-backend-1`, `noir-ghcr-mysql-1` |
| Red / volumen | `noir-ghcr_default` / `noir-ghcr_mysql_data` |
| Frontend / panel | `http://localhost:8082/` / `http://localhost:8082/administracion.html` |
| Backend / MySQL | Puertos internos 8080 y 3306, sin publicación al anfitrión |

```sh
docker compose --env-file .env.ghcr -f compose.ghcr.yaml images
docker compose --env-file .env.ghcr -f compose.ghcr.yaml logs --tail 100 frontend backend mysql
docker compose --env-file .env.ghcr -f compose.ghcr.yaml stop
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --wait
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --force-recreate --wait --wait-timeout 180
```

Los tres servicios tienen healthchecks, dependencias de arranque por salud y
reinicio `unless-stopped`. Los datos persisten al recrear. Los entornos local y
GHCR tienen redes, credenciales y volúmenes independientes; no usar ni eliminar
el volumen original al operar sobre distribución.

### 3.3 Comprobaciones de salud

```powershell
Invoke-RestMethod http://localhost:8081/api/health
Invoke-RestMethod http://localhost:8082/api/health
Invoke-RestMethod http://localhost:8082/api/vehiculos
```

`/api/health` devuelve HTTP 200 y `{"status":"UP"}` cuando responde la aplicación;
no es una comprobación independiente del estado de MySQL. El healthcheck de
MySQL ejecuta `SELECT 1`; el del frontend llega al backend mediante Nginx.
Para revisar una imagen sin mostrar sus variables de ejecución:

```sh
docker image inspect ghcr.io/lgonzalo23/noir/frontend-app:latest --format '{{json .RepoDigests}} {{index .Config.Labels "org.opencontainers.image.revision"}}'
docker image inspect ghcr.io/lgonzalo23/noir/backend-app:latest --format '{{json .RepoDigests}} {{index .Config.Labels "org.opencontainers.image.revision"}}'
```

## 4. Ejecución independiente para desarrollo

Se conserva como alternativa a los tres servicios en Compose. Requiere JDK 21,
`JAVA_HOME` y `bin` en `PATH`, además de Python para el servidor estático opcional.
La primera ejecución del Wrapper necesita Internet para descargar dependencias.

MySQL no publica puerto por defecto. Para conectar Java desde el anfitrión,
combinar `compose.yaml` con un override temporal fuera del repositorio, por
ejemplo `../noir.mysql.local.yaml`, con este contenido:

```yaml
services:
  mysql:
    ports:
      - "127.0.0.1:3306:3306"
```

```sh
docker compose --env-file .env -f compose.yaml -f ../noir.mysql.local.yaml up -d --wait mysql
```

Este modo modifica la publicación del servicio MySQL local; usarlo solo al elegir
esa alternativa y con 3306 libre. No aplicarlo para verificar la distribución
GHCR ni mientras se requiera conservar sin cambios el entorno original.

En PowerShell, cargar `.env` sin mostrar secretos y ejecutar el backend en 18080:

```powershell
Get-Content .env | ForEach-Object {
    if ($_ -match '^([A-Z_][A-Z0-9_]*)=(.*)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
    }
}
$env:CORS_ALLOWED_ORIGINS = 'http://localhost:5500,http://127.0.0.1:5500'
Push-Location backend
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080'
Pop-Location
```

En Linux/macOS, usar un `.env` compatible con shell; entrecomillar valores con
espacios si se carga mediante `.`. Desde la raíz:

```sh
set -a
. ./.env
set +a
cd backend
sh ./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080'
```

El backend sin argumento de puerto utiliza 8080. También puede ejecutarse el JAR
generado por `verify` con `java -jar backend/target/noir-reservas-backend-0.0.1-SNAPSHOT.jar --server.port=18080`.
En otra terminal desde la raíz:

```sh
python tests/serve-frontend.py
```

Abrir `http://127.0.0.1:5500/` o `http://127.0.0.1:5500/noir/`. La subruta refleja
el nombre real del repositorio. La alternativa `python -m http.server 5500
--bind 127.0.0.1 --directory public` sirve solo la raíz. Usar HTTP, no `file://`;
los módulos JavaScript requieren servidor. Detener los procesos con `Ctrl+C`.

## 5. Modelo de datos y API REST

### 5.1 Persistencia y catálogo

Entidades: `Usuario`, `Vehiculo` y `Reserva`; cada reserva tiene relaciones
`ManyToOne` con usuario y vehículo, sin borrados en cascada. Placa y correo son
únicos. Los enums se guardan como texto: `CLIENTE`/`ADMIN` y
`CONFIRMADA`/`CANCELADA`. Precios y totales utilizan `BigDecimal` y columnas DECIMAL.

La carga inicial inserta por placa, sin duplicar ni sobrescribir al reiniciar.
Puede deshabilitarse con `DEMO_DATA_ENABLED=false`. No crea reservas ni clientes;
el administrador se configura por separado.

| Categoría | Marca y modelo | Placa ficticia | Tarifa diaria | Transmisión |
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

Son valores iniciales: la administración puede cambiarlos posteriormente.

### 5.2 Endpoints públicos y autenticación

| Método | Ruta | Acceso / respuesta |
|---|---|---|
| GET | `/api/health` | Público; salud de la aplicación. |
| GET | `/api/vehiculos` | Público; vehículos activos ordenados por ID. |
| GET | `/api/vehiculos/{id}` | Público; detalle activo o 404. |
| POST | `/api/auth/registro` | Público; recibe `nombre`, `correo`, `password`; devuelve perfil, HTTP 201. |
| POST | `/api/auth/login` | Público; recibe `correo`, `password`; devuelve `token`, `tipo`, `expiresIn`, `usuario`. |
| GET | `/api/auth/perfil` | JWT válido; perfil de la identidad autenticada. |

Filtros de catálogo combinables: `marca`, `categoria`, `precioMin` y `precioMax`.
Marca y categoría usan coincidencia exacta sin distinguir mayúsculas y recortan
espacios; `Sedán` lleva tilde. Los precios son inclusivos. Sin resultados se
devuelve `[]`; rangos invertidos, precios negativos, no numéricos o con más de
dos decimales devuelven 400.

El DTO de vehículo contiene `id`, `marca`, `modelo`, `categoria`, `placa`,
`precioDiario`, `transmision`, `imagen` y `activo`. Las imágenes configuradas por
administración pueden ser rutas locales del frontend o direcciones HTTPS; el
frontend conserva la asociación por modelo para las imágenes antiguas del backend.

### 5.3 Reservas de cliente

| Método | Ruta | Acceso / respuesta |
|---|---|---|
| POST | `/api/reservas/cotizar` | Público; días, tarifa y total, HTTP 200 si está disponible. |
| POST | `/api/reservas` | CLIENTE; crea reserva propia CONFIRMADA, HTTP 201. |
| GET | `/api/reservas/mis-reservas` | CLIENTE; historial propio, por ID descendente. |
| GET | `/api/reservas/{id}` | CLIENTE; detalle propio. |
| PATCH | `/api/reservas/{id}/cancelar` | CLIENTE; cancelación propia permitida. |

Cotización y registro reciben `vehiculoId`, `fechaInicio` y `fechaFin`, con fechas
ISO `AAAA-MM-DD`. El inicio debe ser hoy o futuro según `America/Lima`; el final,
estrictamente posterior. La presentación visual utiliza `DD/MM/AAAA`.

Los periodos son `[inicio, fin)`: del 10 al 13 se cobran tres días y otra reserva
puede comenzar el 13. Solo bloquean las reservas CONFIRMADAS que cumplan:

```text
inicioExistente < finSolicitado AND finExistente > inicioSolicitado
```

La tarifa se obtiene de MySQL y el total se calcula en el backend. No se confía
en `usuarioId`, precios, total o estado enviados por el navegador. La identidad
procede del JWT; la tarifa aplicada y el total quedan conservados aunque cambie
el catálogo. El registro vuelve a validar dentro de una transacción
`READ_COMMITTED` y bloquea el vehículo de forma pesimista hasta el commit.
Cotizar no registra ni bloquea un periodo.

Una reserva confirmada puede cancelarse si su inicio es hoy o futuro según Lima.
Se conserva con estado CANCELADA y libera disponibilidad. Repetir la cancelación
o cancelar después del inicio devuelve 409. Las reservas ajenas se tratan como
no encontradas; ADMIN utiliza sus rutas administrativas, no las de CLIENTE.

Ejemplo PowerShell con entrada interactiva, sin credenciales predeterminadas;
utilizar exclusivamente una cuenta y datos de pruebas del entorno seleccionado:

```powershell
$api = 'http://localhost:8082/api'
$cuenta = Get-Credential -Message 'Correo y contraseña del cliente de prueba'
$datos = @{ correo = $cuenta.UserName; password = $cuenta.GetNetworkCredential().Password }
$login = Invoke-RestMethod "$api/auth/login" -Method Post -ContentType application/json -Body ($datos | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.token)" }
Invoke-RestMethod "$api/auth/perfil" -Headers $headers
Invoke-RestMethod "$api/vehiculos?marca=Toyota&categoria=SUV&precioMin=250&precioMax=300"
$hoy = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'America/Lima').Date
$solicitud = @{
    vehiculoId = 1 # Elegir un ID activo del catálogo.
    fechaInicio = $hoy.AddDays(10).ToString('yyyy-MM-dd')
    fechaFin = $hoy.AddDays(13).ToString('yyyy-MM-dd')
} | ConvertTo-Json
Invoke-RestMethod "$api/reservas/cotizar" -Method Post -ContentType application/json -Body $solicitud
$reserva = Invoke-RestMethod "$api/reservas" -Method Post -Headers $headers -ContentType application/json -Body $solicitud
Invoke-RestMethod "$api/reservas/mis-reservas" -Headers $headers
Invoke-RestMethod "$api/reservas/$($reserva.id)" -Headers $headers
Invoke-RestMethod "$api/reservas/$($reserva.id)/cancelar" -Method Patch -Headers $headers
```

### 5.4 Administración

Todas las rutas de esta tabla requieren JWT y rol ADMIN:

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/admin/dashboard` | Totales de vehículos, activos, clientes, confirmadas y canceladas; cinco reservas recientes por ID descendente. |
| GET | `/api/admin/vehiculos` | Listado que incluye inactivos. |
| POST | `/api/admin/vehiculos` | Registro activo. |
| PUT | `/api/admin/vehiculos/{id}` | Edición de datos y tarifa, conserva estado. |
| PATCH | `/api/admin/vehiculos/{id}/estado` | Activar/desactivar con `{"activo":true}` o `false`. |
| GET | `/api/admin/usuarios` | Listar sin contraseñas ni hashes. |
| GET | `/api/admin/usuarios/{id}` | Detalle del usuario. |
| PATCH | `/api/admin/usuarios/{id}/estado` | Activar/desactivar una cuenta. |
| GET | `/api/admin/reservas` | Listar con datos de cliente y vehículo. |
| GET | `/api/admin/reservas/{id}` | Detalle administrativo. |
| PATCH | `/api/admin/reservas/{id}/cancelar` | Cancelar respetando las reglas de fechas y estado. |

Crear/editar vehículos recibe `marca`, `modelo`, `categoria` (`Sedán`, `SUV`,
`Pickup`), `placa`, `precioDiario`, `transmision` (`Manual`, `Automática`) e
`imagen`. Se valida obligatoriedad, longitud, tarifa positiva con dos decimales
y placa única, normalizada a mayúsculas. La imagen debe ser una de las nueve
rutas `img/vehiculos/<modelo>.jpg` admitidas o una URL HTTPS válida sin credenciales.
El backend no la descarga; el navegador muestra una alternativa local si falla.
No hay subida de archivos.

Desactivar un vehículo impide nuevas reservas, sin borrar historial ni cancelar
las existentes. Editar su tarifa no altera importes guardados. La edición
reutiliza el bloqueo del vehículo. No puede desactivarse la cuenta propia ni el
último administrador activo; los cambios de estado de administradores se serializan para
preservar esta protección. No hay eliminación de usuarios ni cambio de rol o
contraseña. Las cancelaciones administrativas conservan historial.

### 5.5 Respuestas de error

| HTTP | Uso |
|---|---|
| 400 | Datos, JSON, fechas, filtros o importes inválidos. |
| 401 | Credenciales incorrectas, usuario inactivo o JWT ausente, inválido o expirado. |
| 403 | Usuario autenticado sin el rol requerido. |
| 404 | Recurso inexistente; vehículo inactivo en catálogo/reservas o reserva ajena. |
| 409 | Correo/placa duplicados, solapamiento, cancelación no permitida, protección administrativa o conflicto de bloqueo. |

Los errores no exponen secretos. El login utiliza el mismo mensaje para correo
inexistente, contraseña incorrecta y usuario inactivo. Las imágenes de
compatibilidad del backend se sirven públicamente desde `/images/vehiculos/**`.

## 6. Frontend y recursos

| Archivo en `public/` | Pantalla |
|---|---|
| `index.html` / `catalogo.html` | Presentación, destacados de API y catálogo con filtros. |
| `registro.html` / `login.html` / `perfil.html` | Alta, autenticación y perfil. |
| `reservar.html` / `mis-reservas.html` | Cotización, confirmación, historial, detalle y cancelación. |
| `administracion.html` | Dashboard y gestión para ADMIN. |
| `creditos.html` | Autores, fuentes y licencias de fotografías. |

`api.js` centraliza HTTP, tiempos de espera y errores. `session.js` administra la
sesión; `images.js` resuelve las fotografías, sin simular vehículos ni precios.
Los módulos administrativos separan vehículos, usuarios y reservas. Los filtros
administrativos se aplican en el navegador sobre datos consultados a la API.

No se utiliza `localStorage` para usuarios, vehículos o reservas. Los datos
externos se insertan mediante nodos DOM y `textContent`; `innerHTML` se limita a
plantillas estáticas de navegación y footer. La cotización queda invalidada al
cambiar sus datos; después del login se exige volver a cotizar antes de confirmar.
Los recursos Bootstrap y sus fuentes son locales; la interfaz no requiere CDN ni
un proceso npm de compilación para funcionar.

## 7. Pruebas y automatización

### 7.1 Ejecución local de pruebas

Desde la raíz, con Java 21 en `PATH`:

```sh
javac -d out src/Reserva.java
javac -cp out -d out test/ReservaTest.java
java -ea -cp out ReservaTest
```

Desde `backend/`, Windows:

```powershell
.\mvnw.cmd --batch-mode --no-transfer-progress '-Dspring.profiles.active=test' verify
```

Linux/macOS:

```sh
sh ./mvnw --batch-mode --no-transfer-progress -Dspring.profiles.active=test verify
```

Las 53 pruebas del backend usan H2 independiente, no necesitan MySQL ni `.env`.
Cubren persistencia, catálogo, autenticación, roles, administrador inicial,
reservas y administración. La concurrencia comprueba que dos peticiones
superpuestas produzcan una reserva y un conflicto; también se prueba el límite
entre el día UTC y Lima. H2 y la clave JWT pública de prueba no se utilizan en
la aplicación desplegada. `verify` también empaqueta el JAR.

Desde la raíz, instalar las dependencias de navegador fijadas:

```sh
npm ci
npm run check:js
```

Windows: `node node_modules/playwright/cli.js install chromium`.
Linux/runner: `npx --no-install playwright install --with-deps chromium`.
La versión fijada selecciona Chromium 159.0.8154.6, revisión 1255.

Con el entorno GHCR ya iniciado y un administrador propio, en PowerShell:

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

Para el entorno de desarrollo, cargar solo las credenciales ADMIN de `.env` y
usar las URLs de 8081. Para el servidor independiente, usar 5500 para frontend y
18080 para API; opcionalmente definir `PREFIX_URL=http://127.0.0.1:5500/noir`.
Las suites conservan compatibilidad con `PLAYWRIGHT_MODULE` para una instalación
alternativa, pero `npm ci` es el procedimiento reproducible recomendado.

Se prueban flujos reales, filtros, fotografías, errores de transporte, JWT,
permisos, confirmaciones y adaptación a 390, 768 y 1440 px. Los errores de red
simulados no sustituyen los datos de negocio de la API. No ejecutar estas suites
contra la base pública de Azure con datos de usuarios.

Los IDs temporales se guardan en `backend/target/frontend-fixtures.json` y
`backend/target/admin-fixtures.json`; las capturas son `frontend-*.png` y
`admin-*.png`. Limpiar exclusivamente esos IDs en el entorno probado: primero
reservas, después usuarios y finalmente vehículos. No vaciar tablas ni eliminar
volúmenes. Para GHCR, todo SQL debe ejecutarse con
`docker compose --env-file .env.ghcr -f compose.ghcr.yaml exec -T mysql`.

### 7.2 Configuración de GitHub Actions

La tabla de eventos y responsabilidades está en el README. Los cuatro archivos
reales están en [`.github/workflows/`](../.github/workflows/). Se usa Ubuntu 24.04,
Java 21 y caché Maven; QA añade caché npm y las dependencias fijadas de navegador.
Los comandos fallidos detienen la validación.

Los workflows de Pages y GHCR llaman cada uno a `qa.yml` mediante `workflow_call`
para el mismo commit y declaran `needs: validate` antes de publicar. Se repite QA
para evitar depender del orden de otros workflows o del resultado de un commit
diferente de la PR. Pages usa concurrencia y GHCR serializa sus publicaciones.
La configuración de protección de ramas/rulesets debe exigir las comprobaciones
correspondientes a `build` y `qa`; no se administra desde un archivo del proyecto.

QA utiliza `noir-ci-<run_id>-<run_attempt>` con
[`tests/ci/compose.override.yaml`](../tests/ci/compose.override.yaml). Sus imágenes
y volumen `<proyecto>_mysql_data` son exclusivos. `prepare-env.cjs` genera
credenciales y administrador temporales en `backend/target/qa/.env`, enmascara
secretos y exporta las variables E2E a Actions. No requiere secretos personales
ni la base local. Los servicios deben estar saludables antes de las suites.

El paso final `if: always()` retira únicamente los contenedores y volumen de esa
ejecución. Ante fallo se conservan siete días reportes de texto de Surefire,
capturas y logs saneados por `collect-artifacts.cjs`; se excluyen `.env`, fixtures,
JAR y trazas HTTP. No subir `backend/target/` completo como artefacto.

Para reproducir ese QA aislado en PowerShell 7, usar una terminal nueva sin
variables personales DB/JWT/ADMIN, Docker en `PATH` y un puerto libre, después de
instalar las dependencias y Chromium indicados en 7.1:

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

Esa eliminación se limita al volumen temporal recién creado, nunca a los
volúmenes de desarrollo o distribución. No se eliminan imágenes existentes.

### 7.3 Permisos y publicación GHCR

Los workflows requieren `contents: read`. Solo el publicador de imágenes recibe
`packages: write` y se autentica con `secrets.GITHUB_TOKEN`, proporcionado por
GitHub; no necesita PAT ni credenciales locales. Para paquetes existentes,
revisar que Actions del repositorio tenga acceso y que estén vinculados a `noir`.

Buildx construye frontend desde la raíz y backend desde `backend/`; la matriz
publica `ghcr.io/lgonzalo23/noir/frontend-app` y
`ghcr.io/lgonzalo23/noir/backend-app` con `latest` y `sha-<SHA completo>`.
Se añaden metadatos OCI de origen/revisión y cachés separadas por imagen. No se
pasan secretos como argumentos de construcción. Los comandos de descarga y
selección de etiquetas están en la sección 3.2.

### 7.4 Estado de verificación

Estado confirmado del proyecto:

- 53 pruebas automatizadas del backend aprobadas.
- Pruebas Java originales aprobadas.
- Suites Playwright de cliente y administrador aprobadas.
- 13 de 13 pruebas funcionales manuales en Azure aprobadas.
- GitHub Pages validado funcionalmente.
- Cuatro workflows CI/CD ejecutados satisfactoriamente.

En la etapa 8.8 se verificó la ejecución desde GHCR sin reconstruir, los tres
healthchecks, la persistencia tras recrear y la conservación del entorno original.
La reorganización de estos documentos no implica una nueva ejecución de pruebas
ni una nueva comprobación de disponibilidad de los servicios públicos.

## 8. GitHub Pages y Azure

Las direcciones públicas están centralizadas en la sección 9 del
[README](../README.md#9-despliegue-en-azure-y-github-pages).
Son despliegues realizados, no tareas pendientes.

### 8.1 GitHub Pages: despliegue automático

En Settings → Pages se utiliza GitHub Actions como fuente. El workflow `cd.yml`
prepara y publica una copia de `public/` en `backend/target/pages/`. El script
`tests/ci/prepare-pages.cjs` comprueba el repositorio `lgonzalo23/noir` y configura
la API mediante la variable pública de Actions **`PUBLIC_API_URL`**. Para el
backend público indicado en el README, el valor correspondiente es:

```text
https://noir-backend.thankfulcoast-f46e7f31.chilecentral.azurecontainerapps.io/api
```

La variable se administra en Settings → Secrets and variables → Actions →
Variables. No es una contraseña. Si falta, apunta a localhost o no cumple el
formato HTTPS terminado en `/api`, el script detiene la publicación; este es un
control de configuración, no el estado pendiente actual del despliegue.
El job preparador tiene `pages: read`; el job de despliegue tiene `pages: write`
e `id-token: write`, con el entorno `github-pages`.

La ruta pública del proyecto es `/noir/`, no `/noir-reservas/`. Los enlaces y
recursos son relativos. Para las llamadas desde Pages, el backend debe autorizar
el origen `https://lgonzalo23.github.io` en CORS, sin incluir la ruta del proyecto.

### 8.2 Azure: implementación manual

Frontend y backend se implementaron manualmente en **Azure Container Apps** a
partir de imágenes publicadas en GHCR. La configuración real del entorno académico es:

| Parámetro | Configuración |
|---|---|
| Suscripción | Azure for Students |
| Grupo de recursos | `rg-noir` |
| Entorno de Container Apps | `noir-env` |
| Región / perfil | Chile Central / Consumption |
| Backend | 0.5 vCPU, 1 GiB, puerto de destino 8080 |
| Frontend | 0.25 vCPU, 0.5 GiB, puerto de destino 80 |
| Réplicas por aplicación | Mínimo 0, máximo 1 |
| Período de recuperación | 300 segundos |
| Intervalo de sondeo | 30 segundos |
| Entrada | Pública HTTPS, sin conexiones inseguras |
| Base de datos administrada | Azure Database for MySQL, MySQL 8.4 |
| Host MySQL | `noir-mysql.mysql.database.azure.com` |
| Base de datos / usuario de aplicación | `noir_reservas` / `noir_app` |

Variables y propiedades del backend en Azure:

| Variable o propiedad | Valor |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `dev` |
| Hibernate `ddl-auto` | `update` |
| `SERVER_FORWARD_HEADERS_STRATEGY` | `framework` |
| `DB_HOST` / `DB_PORT` | `noir-mysql.mysql.database.azure.com` / `3306` |
| `DB_NAME` / `DB_USER` | `noir_reservas` / `noir_app` |
| `DEMO_DATA_ENABLED` | `true` |
| `ADMIN_ENABLED` | `true` durante la inicialización |

La conexión JDBC utilizada incluye la zona horaria de Lima y la verificación de
identidad TLS del servidor:

```text
jdbc:mysql://noir-mysql.mysql.database.azure.com:3306/noir_reservas?connectionTimeZone=America/Lima&sslMode=VERIFY_IDENTITY
```

El contenedor frontend configura `BACKEND_URL` con la dirección HTTPS pública
del backend, sin `/api` ni barra final:

```text
https://noir-backend.thankfulcoast-f46e7f31.chilecentral.azurecontainerapps.io
```

`CORS_ALLOWED_ORIGINS` del backend incluye los dos orígenes autorizados, sin rutas:

```text
https://lgonzalo23.github.io,https://noir-frontend.thankfulcoast-f46e7f31.chilecentral.azurecontainerapps.io
```

Los secretos de Azure se vinculan a las variables del backend sin documentar sus valores:

| Secreto de Azure | Variable |
|---|---|
| `db-password` | `DB_PASSWORD` |
| `jwt-secret` | `JWT_SECRET` |
| `admin-password` | `ADMIN_PASSWORD` |

El firewall de MySQL permite la IP local autorizada y el acceso desde servicios
de Azure. Este último permiso es amplio: no se limita exclusivamente a las dos
Container Apps de Noir y corresponde a la configuración académica del proyecto.
No se publica aquí la IP autorizada ni ningún valor de contraseña o secreto JWT.

**GitHub Pages y el frontend de Azure utilizan la misma API y base de datos**;
los cambios realizados desde cualquiera de las dos interfaces afectan al mismo sistema.

La publicación automática en GHCR no actualiza por sí sola los contenedores de
Azure. La selección de imagen y revisión, ingress, conexión a MySQL, variables y
secretos se gestionan manualmente en ese entorno. No existe un workflow Azure
ni una plantilla de infraestructura Azure versionada en este repositorio.

El frontend utiliza el proxy Nginx; Pages consulta directamente la API pública.
Los archivos Compose describen los entornos locales, no configuran los recursos
de Azure. La URL JDBC de `application.yml` incluye `connectionTimeZone=America/Lima`;
el parámetro adicional `sslMode=VERIFY_IDENTITY` corresponde a la conexión del
despliegue Azure documentada arriba. El perfil `dev` con `ddl-auto=update` se utiliza
en este entorno académico y no representa una estrategia de migraciones de producción.

Limitaciones: el despliegue de contenedores en Azure continúa siendo manual y el
escalado a cero puede provocar arranques en frío. Está pendiente verificar los
costos y el crédito estudiantil disponible; esta configuración no implica costo
cero. Los cuatro workflows se ejecutaron satisfactoriamente con advertencias de
obsolescencia de GitHub Actions que no impidieron su ejecución.

## 9. Créditos, licencias y mantenimiento documental

Las nueve fotografías de vehículos corresponden a modelos concretos y proceden
de Wikimedia Commons. Autores, fuentes, licencias individuales y enlaces se
conservan íntegramente en [creditos.json](../public/img/creditos.json) y se muestran
en [creditos.html](../public/creditos.html). No se sustituyen sus licencias por
una licencia general del proyecto. Año, versión y color son referenciales;
el encuadre de presentación se aplica mediante CSS.

La portada muestra un Porsche 718 Cayman en carretera fotografiado por **Kahl
Orr**, obtenido de Unsplash bajo su licencia de uso. Su crédito y fuente también
están en ese registro. Es una fotografía de presentación, no un vehículo añadido
al catálogo. Las ilustraciones SVG anteriores del backend se mantienen por
compatibilidad; las fotos de los modelos se sirven desde el frontend.

Bootstrap y Bootstrap Icons conservan sus licencias MIT en
[`public/vendor/bootstrap/LICENSE`](../public/vendor/bootstrap/LICENSE) y
[`public/vendor/bootstrap-icons/LICENSE`](../public/vendor/bootstrap-icons/LICENSE).
Los archivos de crédito, fotografías y licencias no se modifican al reorganizar
esta documentación.

Referencias de las herramientas: [workflows reutilizables de GitHub](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows),
[Playwright en CI](https://playwright.dev/docs/ci) y
[Docker Build Push Action](https://github.com/docker/build-push-action).
