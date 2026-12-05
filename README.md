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

## Backend: persistencia y catálogo

Requiere un JDK 21 y conexión a Internet en la primera ejecución para descargar
Maven y las dependencias. No requiere Maven instalado globalmente. Para ejecutar
la aplicación se requiere MySQL; Docker y Docker Compose permiten iniciarlo localmente.
Configurar `JAVA_HOME` con la carpeta del JDK 21 y añadir su directorio `bin` al `PATH`.

Se utiliza Spring Boot 4.2.0, Spring Web MVC, Spring Data JPA, MySQL Connector,
Bean Validation y Spring Boot Test. El Maven Wrapper oficial 3.3.4 descarga Maven
3.9.11 automáticamente. El frontend continúa independiente. No hay autenticación,
Spring Security, Flyway ni endpoints para registrar usuarios o reservas en esta etapa.

### Configurar e iniciar MySQL

Desde la raíz del repositorio:

```powershell
Copy-Item .env.example .env
```

Si `.env` ya existe, conservarlo. Completar `DB_PASSWORD` y `MYSQL_ROOT_PASSWORD`
con contraseñas locales distintas. El ejemplo no contiene credenciales reales.
Usar líneas `CLAVE=VALOR`, sin comillas, y mantener `.env` fuera de Git.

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
No se crean usuarios ni reservas de demostración.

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
contraseña está reservado para hashes de la futura etapa de autenticación.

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
