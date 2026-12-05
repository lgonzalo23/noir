# Noir - CI/CD

Caso académico del curso Herramientas de Desarrollo.

## Estructura

- `src/`: programa Java del módulo de reservas.
- `test/`: pruebas automáticas.
- `public/`: frontend estático para el despliegue.
- `backend/`: API Spring Boot con Java 21 y Maven Wrapper.
- `compose.yaml`: MySQL local con volumen persistente.
- `.env.example`: variables de ejemplo; copiar a `.env` para uso local.
- `.github/workflows/`: flujos de Integración Continua, Control de Calidad y Despliegue Continuo.

## Flujo

develop → CI → Pull Request → QA → main → CD

## Backend: catálogo, autenticación y roles

Requiere un JDK 21 y conexión a Internet en la primera ejecución para descargar
Maven y las dependencias. No requiere Maven instalado globalmente. Para ejecutar
la aplicación se requiere MySQL; Docker y Docker Compose permiten iniciarlo localmente.
Configurar `JAVA_HOME` con la carpeta del JDK 21 y añadir su directorio `bin` al `PATH`.

Se utiliza Spring Boot 4.2.0, Spring Web MVC, Spring Data JPA, MySQL Connector,
Bean Validation, Spring Security, JJWT 0.13.0 y Spring Boot Test. El Maven Wrapper
oficial 3.3.4 descarga Maven 3.9.11 automáticamente. El frontend continúa independiente.
No hay Flyway, OAuth2, recuperación de contraseña, refresh tokens, panel administrativo
ni endpoints para registrar reservas en esta etapa.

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

MySQL 8.4 se publica solo en `127.0.0.1` y guarda los datos en el volumen
`mysql_data` de Compose. `docker compose down` detiene y retira el contenedor sin
borrar el volumen. No utilizar `down -v` si se desean conservar los datos.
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
requiere `ADMIN`; todavía no hay controladores administrativos de producción.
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
envía el JWT en `Authorization`. Se admiten GET, POST y OPTIONS y las cabeceras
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

Cada categoría utiliza una ilustración SVG local compartida, creada para este
proyecto y servida desde `/images/vehiculos/`. Son imágenes ilustrativas, no fotos
de modelos concretos. No se modifica el frontend en esta etapa.

Las entidades son `Usuario`, `Vehiculo` y `Reserva`. Cada reserva referencia un
usuario y un vehículo mediante claves foráneas y relaciones `ManyToOne`, sin
borrados en cascada. Los enums se almacenan como texto: `Rol` (`CLIENTE`, `ADMIN`)
y `EstadoReserva` (`CONFIRMADA`, `CANCELADA`). Precios e importes usan `BigDecimal`
y columnas `DECIMAL`; placa y correo tienen restricciones únicas. El campo de
contraseña almacena exclusivamente hashes BCrypt para usuarios creados por autenticación.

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
