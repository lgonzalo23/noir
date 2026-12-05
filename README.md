# Noir - CI/CD

Caso académico del curso Herramientas de Desarrollo.

## Estructura

- `src/`: programa Java del módulo de reservas.
- `test/`: pruebas automáticas.
- `public/`: frontend estático para el despliegue.
- `backend/`: API Spring Boot con Java 21 y Maven Wrapper.
- `.github/workflows/`: flujos de Integración Continua, Control de Calidad y Despliegue Continuo.

## Flujo

develop → CI → Pull Request → QA → main → CD

## Backend: configuración base

Requiere un JDK 21 y conexión a Internet en la primera ejecución para descargar
Maven y las dependencias. No requiere Maven instalado globalmente ni una base de datos.
Configurar `JAVA_HOME` con la carpeta del JDK 21 y añadir su directorio `bin` al `PATH`.

Se utiliza Spring Boot 4.2.0, Spring Web MVC y Spring Boot Test. El Maven Wrapper
oficial 3.3.4 descarga Maven 3.9.11 automáticamente. Esta etapa solo implementa
la comprobación de funcionamiento del backend; el frontend continúa independiente.

### Ejecutar en Windows (PowerShell)

Desde la raíz del repositorio:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

### Ejecutar en Linux o macOS

```sh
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

### Pruebas del backend

Desde `backend/`, en Windows:

```powershell
.\mvnw.cmd --batch-mode --no-transfer-progress verify
```

En Linux o macOS:

```sh
sh ./mvnw --batch-mode --no-transfer-progress verify
```

La prueba inicia la aplicación en un puerto aleatorio y verifica el estado HTTP,
el tipo de contenido y el JSON de `/api/health`. `verify` también empaqueta el backend.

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
